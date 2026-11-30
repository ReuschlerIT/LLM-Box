#!/usr/bin/env python3
"""Rendert ein Office-Dokument (docx/xlsx/pptx) zu PNG-Seiten zur Sichtprüfung.

  python preview.py datei.docx [ausgabeordner] [--dpi 70]

Ergebnis: ausgabeordner/seite-1.png, seite-2.png ... und eine PDF. Danach die Bilder ansehen
(falls das Modell Bilder lesen kann) oder mit read_any.py die PDF-Textform prüfen.
"""
import glob
import os
import shutil
import subprocess
import sys
import tempfile


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dpi = "70"
    if "--dpi" in sys.argv:
        dpi = sys.argv[sys.argv.index("--dpi") + 1]
        args = [a for a in args if a != dpi]
    if not args:
        sys.exit(__doc__)
    src = os.path.abspath(args[0])
    out = os.path.abspath(args[1]) if len(args) > 1 else os.path.splitext(src)[0] + "_preview"
    os.makedirs(out, exist_ok=True)
    exe = shutil.which("soffice") or shutil.which("libreoffice")
    if not exe:
        sys.exit("LibreOffice (soffice) fehlt. Installieren oder Vorschau überspringen.")
    prof = tempfile.mkdtemp()
    subprocess.run([exe, f"-env:UserInstallation=file://{prof}", "--headless", "--convert-to", "pdf", "--outdir", out, src],
                   check=True, capture_output=True, timeout=240)
    pdf = os.path.join(out, os.path.splitext(os.path.basename(src))[0] + ".pdf")
    for old in glob.glob(os.path.join(out, "seite-*.png")):
        os.remove(old)
    subprocess.run(["pdftoppm", "-png", "-r", dpi, pdf, os.path.join(out, "seite")], check=True)
    for f in sorted(glob.glob(os.path.join(out, "seite-*.png"))):
        print(f)
    print(f"PDF: {pdf}")


if __name__ == "__main__":
    main()
