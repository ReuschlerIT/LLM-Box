#!/usr/bin/env python3
"""Berechnet alle Formeln einer Excel-Datei neu (LibreOffice) und meldet Formelfehler.

  python xlsx_recalc.py datei.xlsx [--timeout 90]

Warum nötig: openpyxl schreibt Formeln nur als Text. Bis eine Tabellenkalkulation sie berechnet hat,
haben die Zellen keinen Wert (pandas und viele Vorschauen zeigen leer). Dieses Skript lässt LibreOffice
rechnen und überschreibt die Datei mit den berechneten Werten (Formeln bleiben erhalten).

Ausgabe (JSON): status success|errors_found, total_formulas, total_errors, error_summary mit Zellen.
Exit-Code 0 auch bei errors_found. IMMER das JSON lesen, nicht nur den Exit-Code.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

import openpyxl

ERRORS = ("#REF!", "#DIV/0!", "#VALUE!", "#NAME?", "#N/A", "#NULL!", "#NUM!", "Err:")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--timeout", type=int, default=90)
    a = ap.parse_args()
    src = os.path.abspath(a.path)
    if not os.path.exists(src):
        print(json.dumps({"error": f"Datei nicht gefunden: {src}"}))
        sys.exit(1)
    exe = shutil.which("soffice") or shutil.which("libreoffice")
    if not exe:
        print(json.dumps({"error": "LibreOffice (soffice) nicht installiert. Formeln können nicht berechnet werden."}))
        sys.exit(1)

    tmp = tempfile.mkdtemp()
    prof = tempfile.mkdtemp()
    try:
        subprocess.run([exe, f"-env:UserInstallation=file://{prof}", "--headless", "--calc",
                        "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", tmp, src],
                       check=True, capture_output=True, timeout=a.timeout)
    except Exception as e:
        print(json.dumps({"error": f"Neuberechnung fehlgeschlagen: {type(e).__name__}: {e}"}))
        sys.exit(1)
    out = os.path.join(tmp, os.path.basename(src))
    if not os.path.exists(out):
        cands = [f for f in os.listdir(tmp) if f.endswith(".xlsx")]
        if not cands:
            print(json.dumps({"error": "LibreOffice lieferte keine Datei"}))
            sys.exit(1)
        out = os.path.join(tmp, cands[0])

    wb_v = openpyxl.load_workbook(out, data_only=True)
    wb_f = openpyxl.load_workbook(out, data_only=False)
    total_formulas = 0
    errs = {}
    for ws in wb_f.worksheets:
        wv = wb_v[ws.title]
        for row in ws.iter_rows():
            for c in row:
                if isinstance(c.value, str) and c.value.startswith("="):
                    total_formulas += 1
                v = wv[c.coordinate].value
                if isinstance(v, str) and v.startswith(ERRORS):
                    errs.setdefault(v.split()[0], []).append(f"{ws.title}!{c.coordinate}")
    shutil.copyfile(out, src)
    total_errors = sum(len(v) for v in errs.values())
    res = {"status": "errors_found" if total_errors else "success",
           "total_formulas": total_formulas, "total_errors": total_errors}
    if errs:
        res["error_summary"] = {k: {"count": len(v), "cells": v[:30]} for k, v in errs.items()}
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
