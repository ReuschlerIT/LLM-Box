#!/usr/bin/env python3
"""Überblick über eine Excel-Datei, bevor man sie bearbeitet.

  python xlsx_inspect.py datei.xlsx

Zeigt je Blatt: Größe, Kopfzeile, Beispielzeilen, Anzahl Formeln, verbundene Zellen, Eingabe-Hinweise
(farbige/gefüllte Zellen), Datenüberprüfung, Diagramme, Bilder und definierte Namen. So werden bestehende Konventionen erkannt und eingehalten.
"""
import sys

import openpyxl


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    wb = openpyxl.load_workbook(path)           # Formeln
    wv = openpyxl.load_workbook(path, data_only=True)   # gespeicherte Werte
    print(f"Datei: {path}")
    print(f"Blätter: {[ws.title for ws in wb.worksheets]}")
    if wb.defined_names:
        names = list(wb.defined_names.keys()) if hasattr(wb.defined_names, "keys") else [d.name for d in wb.defined_names.definedName]
        print(f"Definierte Namen: {names}")
    for ws in wb.worksheets:
        v = wv[ws.title]
        formulas = [(c.coordinate, c.value) for r in ws.iter_rows() for c in r
                    if isinstance(c.value, str) and c.value.startswith("=")]
        uncomputed = sum(1 for coord, _ in formulas if v[coord].value is None)
        fills = {}
        for r in ws.iter_rows():
            for c in r:
                if c.fill and c.fill.fgColor and c.fill.fill_type == "solid":
                    col = c.fill.fgColor.rgb if isinstance(c.fill.fgColor.rgb, str) else "theme"
                    fills.setdefault(col, []).append(c.coordinate)
        print(f"\n=== Blatt '{ws.title}' ({ws.dimensions}; {ws.max_row} Zeilen x {ws.max_column} Spalten) ===")
        print(f"Formeln: {len(formulas)}" + (f"  (davon {uncomputed} ohne berechneten Wert: xlsx_recalc.py ausführen)" if uncomputed else ""))
        if ws.merged_cells.ranges:
            print(f"Verbundene Zellen: {[str(r) for r in list(ws.merged_cells.ranges)[:10]]}")
        if ws.freeze_panes:
            print(f"Fixierte Fenster: {ws.freeze_panes}")
        if getattr(ws, "_charts", None):
            print(f"Diagramme: {len(ws._charts)}")
        if getattr(ws, "_images", None):
            print(f"Bilder: {len(ws._images)}")
        if ws.data_validations and ws.data_validations.dataValidation:
            print(f"Datenüberprüfung: {len(ws.data_validations.dataValidation)} Regeln")
        if fills:
            top = sorted(fills.items(), key=lambda kv: -len(kv[1]))[:4]
            print("Gefüllte Zellen (mögliche Eingabe-/Kopfbereiche): " +
                  "; ".join(f"{k}: {len(c)} Zellen z.B. {c[:3]}" for k, c in top))
        print("Erste Zeilen:")
        for i, row in enumerate(v.iter_rows(values_only=True)):
            if i >= 6:
                break
            print("  ", [("" if x is None else x) for x in row][:12])
        for coord, f in formulas[:5]:
            print(f"  Formel {coord}: {f}")


if __name__ == "__main__":
    main()
