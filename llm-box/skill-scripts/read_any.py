#!/usr/bin/env python3
"""Liest fast jede Datei als Text/Markdown, damit ein Modell sie verstehen kann.

Aufruf:
  python read_any.py DATEI [--max-chars 20000] [--pages 1-5] [--sheet NAME] [--formulas]

Unterstützt: docx, xlsx/xlsm, csv/tsv, pptx, pdf (inkl. OCR-Rückfall), odt/ods/odp/doc/xls/ppt/rtf
(über LibreOffice), Bilder (OCR), txt/md/json/xml/html/yaml/py usw., zip (Inhaltsliste).
Gibt Markdown auf stdout aus. Bei Abschneiden steht am Ende ein deutlicher Hinweis.
"""
import argparse
import csv
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile


def parse_pages(spec, total):
    if not spec:
        return list(range(total))
    pages = set()
    for part in spec.split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-", 1)
            pages.update(range(int(a) - 1, min(int(b), total)))
        else:
            pages.add(int(part) - 1)
    return sorted(p for p in pages if 0 <= p < total)


def md_table(rows):
    rows = [["" if c is None else str(c).replace("\n", " ").replace("|", "\\|") for c in r] for r in rows]
    if not rows:
        return ""
    width = max(len(r) for r in rows)
    rows = [r + [""] * (width - len(r)) for r in rows]
    out = ["| " + " | ".join(rows[0]) + " |", "|" + "---|" * width]
    out += ["| " + " | ".join(r) + " |" for r in rows[1:]]
    return "\n".join(out)


# ---------------------------------------------------------------- docx
def read_docx(path, **_):
    import docx
    from docx.table import Table
    from docx.text.paragraph import Paragraph
    d = docx.Document(path)
    out = []
    body = d.element.body
    for child in body.iterchildren():
        tag = child.tag.split("}")[1]
        if tag == "p":
            p = Paragraph(child, d)
            t = p.text.strip()
            if not t:
                continue
            style = (p.style.name or "").lower() if p.style is not None else ""
            if style.startswith("heading"):
                lvl = "".join(c for c in style if c.isdigit()) or "1"
                out.append("#" * min(int(lvl), 6) + " " + t)
            elif style == "title":
                out.append("# " + t)
            elif "list" in style:
                out.append("- " + t)
            else:
                out.append(t)
        elif tag == "tbl":
            tb = Table(child, d)
            out.append(md_table([[c.text for c in r.cells] for r in tb.rows]))
    for i, s in enumerate(d.sections):
        for kind, part in (("Kopfzeile", s.header), ("Fußzeile", s.footer)):
            txt = " ".join(p.text for p in part.paragraphs if p.text.strip())
            if txt:
                out.append(f"_{kind} (Abschnitt {i+1}): {txt}_")
    return "\n\n".join(out)


# ---------------------------------------------------------------- xlsx / csv
def read_xlsx(path, sheet=None, formulas=False, max_rows=200, **_):
    import openpyxl
    wb_v = openpyxl.load_workbook(path, data_only=True)
    wb_f = openpyxl.load_workbook(path, data_only=False)
    out = []
    uncomputed = 0
    for ws in wb_v.worksheets:
        if sheet and ws.title != sheet:
            continue
        wf_ = wb_f[ws.title]
        out.append(f"## Blatt: {ws.title}  (Bereich {ws.dimensions}, {ws.max_row} Zeilen x {ws.max_column} Spalten)")
        rows = []
        for i, row in enumerate(ws.iter_rows()):
            if i >= max_rows:
                out.append(f"_... weitere {ws.max_row - max_rows} Zeilen nicht gezeigt (--sheet und --max-chars nutzen)_")
                break
            vals = []
            for c in row:
                v = c.value
                f = wf_[c.coordinate].value
                if v is None and isinstance(f, str) and f.startswith("="):
                    uncomputed += 1
                    v = f"{f} (NICHT BERECHNET)"
                vals.append(v)
            rows.append(vals)
        # leere Zeilen am Ende abschneiden
        while rows and all(c is None for c in rows[-1]):
            rows.pop()
        out.append(md_table(rows))
        if formulas:
            wf = wb_f[ws.title]
            fl = []
            for r in wf.iter_rows():
                for c in r:
                    if isinstance(c.value, str) and c.value.startswith("="):
                        fl.append(f"{c.coordinate}: {c.value}")
            if fl:
                out.append("**Formeln:**\n" + "\n".join(f"- {x}" for x in fl[:150]))
                if len(fl) > 150:
                    out.append(f"_... {len(fl)-150} weitere Formeln_")
    if uncomputed:
        out.append(f"_Hinweis: {uncomputed} Formelzellen haben keinen gespeicherten Wert (Datei wurde nie in Excel/LibreOffice berechnet). "
                   f"Mit office-xlsx/scripts/xlsx_recalc.py berechnen lassen._")
    if sheet and not out:
        out.append(f"Blatt '{sheet}' nicht gefunden. Vorhanden: {[w.title for w in wb_v.worksheets]}")
    return "\n\n".join(out)


def read_csv(path, max_rows=200, **_):
    with open(path, "r", encoding="utf-8-sig", errors="replace", newline="") as f:
        sample = f.read(4096)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        except csv.Error:
            dialect = csv.excel
        rows = []
        total = 0
        for r in csv.reader(f, dialect):
            total += 1
            if total <= max_rows:
                rows.append(r)
    txt = f"Trennzeichen: {dialect.delimiter!r}, {total} Zeilen\n\n" + md_table(rows)
    if total > max_rows:
        txt += f"\n\n_... {total-max_rows} weitere Zeilen nicht gezeigt_"
    return txt


# ---------------------------------------------------------------- pptx
def read_pptx(path, **_):
    from pptx import Presentation
    prs = Presentation(path)
    out = []
    for i, slide in enumerate(prs.slides, 1):
        out.append(f"## Folie {i}")
        for sh in slide.shapes:
            if sh.has_text_frame and sh.text_frame.text.strip():
                tag = "**" if sh == getattr(slide.shapes, "title", None) else ""
                lines = [p.text.strip() for p in sh.text_frame.paragraphs if p.text.strip()]
                out.append("\n".join(f"- {tag}{l}{tag}" for l in lines))
            if getattr(sh, "has_table", False) and sh.has_table:
                out.append(md_table([[c.text for c in r.cells] for r in sh.table.rows]))
            if sh.shape_type == 13:
                out.append(f"[Bild: {sh.name}]")
            if getattr(sh, "has_chart", False) and sh.has_chart:
                ch = sh.chart
                out.append(f"[Diagramm: {ch.chart_type}]")
        if slide.has_notes_slide and slide.notes_slide.notes_text_frame.text.strip():
            out.append("_Notizen:_ " + slide.notes_slide.notes_text_frame.text.strip())
    return "\n\n".join(out)


# ---------------------------------------------------------------- pdf
def ocr_image(img):
    import pytesseract
    return pytesseract.image_to_string(img, lang=os.environ.get("OCR_LANG", "deu+eng"))


def read_pdf(path, pages=None, **_):
    import pdfplumber
    out = []
    with pdfplumber.open(path) as pdf:
        total = len(pdf.pages)
        out.append(f"_PDF mit {total} Seiten_")
        empty = 0
        for idx in parse_pages(pages, total):
            page = pdf.pages[idx]
            text = (page.extract_text() or "").strip()
            tables = page.extract_tables() or []
            if not text:
                empty += 1
                try:  # Scan -> OCR
                    img = page.to_image(resolution=200).original
                    text = ocr_image(img).strip()
                    if text:
                        text = "_(per OCR erkannt)_\n" + text
                except Exception as e:  # noqa
                    text = f"_(kein Text, OCR nicht möglich: {type(e).__name__})_"
            out.append(f"## Seite {idx+1}\n\n{text}")
            for t in tables:
                if t and len(t) > 1:
                    out.append("**Tabelle:**\n" + md_table(t))
    return "\n\n".join(out)


# ---------------------------------------------------------------- LibreOffice-Konvertierung
def convert_with_soffice(path, target):
    exe = shutil.which("soffice") or shutil.which("libreoffice")
    if not exe:
        raise RuntimeError("LibreOffice (soffice) nicht installiert, kann Format nicht lesen")
    tmp = tempfile.mkdtemp()
    subprocess.run([exe, "--headless", "--convert-to", target, "--outdir", tmp, path],
                   check=True, capture_output=True, timeout=180)
    for f in os.listdir(tmp):
        return os.path.join(tmp, f)
    raise RuntimeError("Konvertierung lieferte keine Datei")


def read_image(path, **_):
    from PIL import Image
    im = Image.open(path)
    txt = ""
    try:
        txt = ocr_image(im).strip()
    except Exception as e:  # noqa
        txt = f"(OCR nicht verfügbar: {type(e).__name__})"
    return f"_Bild {im.size[0]}x{im.size[1]} px, Modus {im.mode}_\n\n{txt or '(kein Text erkannt)'}"


def read_zip(path, **_):
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
    return "ZIP-Inhalt (" + str(len(names)) + " Einträge):\n" + "\n".join("- " + n for n in names[:200])


def read_text(path, **_):
    with open(path, "rb") as f:
        raw = f.read()
    for enc in ("utf-8-sig", "utf-16", "cp1252", "latin-1"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--max-chars", type=int, default=20000)
    ap.add_argument("--pages", help="z.B. 1-3,7 (nur PDF)")
    ap.add_argument("--sheet", help="nur dieses Excel-Blatt")
    ap.add_argument("--formulas", action="store_true", help="Excel-Formeln zusätzlich auflisten")
    a = ap.parse_args()

    p = a.path
    if not os.path.exists(p):
        sys.exit(f"Datei nicht gefunden: {p}")
    ext = os.path.splitext(p)[1].lower()
    kw = dict(pages=a.pages, sheet=a.sheet, formulas=a.formulas)

    try:
        if ext in (".docx", ".dotx"):
            text = read_docx(p, **kw)
        elif ext in (".xlsx", ".xlsm", ".xltx"):
            text = read_xlsx(p, **kw)
        elif ext in (".csv", ".tsv"):
            text = read_csv(p, **kw)
        elif ext in (".pptx", ".potx"):
            text = read_pptx(p, **kw)
        elif ext == ".pdf":
            text = read_pdf(p, **kw)
        elif ext in (".doc", ".odt", ".rtf"):
            text = read_docx(convert_with_soffice(p, "docx"), **kw)
        elif ext in (".xls", ".ods"):
            text = read_xlsx(convert_with_soffice(p, "xlsx"), **kw)
        elif ext in (".ppt", ".odp"):
            text = read_pptx(convert_with_soffice(p, "pptx"), **kw)
        elif ext in (".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp", ".gif", ".webp"):
            text = read_image(p, **kw)
        elif ext == ".zip":
            text = read_zip(p, **kw)
        else:
            text = read_text(p, **kw)
    except Exception as e:
        sys.exit(f"FEHLER beim Lesen von {p}: {type(e).__name__}: {e}")

    if len(text) > a.max_chars:
        total = len(text)
        text = text[:a.max_chars] + f"\n\n[... ABGESCHNITTEN: {total - a.max_chars} von {total} Zeichen fehlen. " \
                                    f"Mit --pages / --sheet / --max-chars gezielt weiterlesen ...]"
    print(text)


if __name__ == "__main__":
    main()
