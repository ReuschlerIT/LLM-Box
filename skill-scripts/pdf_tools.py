#!/usr/bin/env python3
"""Ein Werkzeug für alle PDF-Aufgaben.

  info      datei.pdf                                  Seiten, Metadaten, Verschlüsselung, Text oder Scan?
  text      datei.pdf [--pages 1-3] [--layout]         Text extrahieren (--layout erhält Spalten)
  tables    datei.pdf ausgabe.xlsx|ordner [--pages 2]  Tabellen als Excel (je Tabelle ein Blatt) oder CSV
  merge     aus.pdf a.pdf b.pdf c.pdf                  zusammenfügen
  split     datei.pdf ordner                           jede Seite einzeln
  extract   datei.pdf aus.pdf 1-3,7                    bestimmte Seiten herausziehen
  rotate    datei.pdf aus.pdf 90 [--pages 2,4]         Seiten drehen (90, 180, 270)
  images    datei.pdf ordner                           eingebettete Bilder herausziehen
  render    datei.pdf ordner [--dpi 100] [--pages 1]   Seiten als PNG (zum Ansehen)
  ocr       datei.pdf aus.pdf|aus.txt [--lang deu+eng] Scan durchsuchbar machen (.pdf) oder Text (.txt)
  md2pdf    eingabe.md aus.pdf [--title "Titel"]       Markdown als PDF
  watermark datei.pdf aus.pdf "ENTWURF" [--opacity 0.15]
  encrypt   datei.pdf aus.pdf PASSWORT                 mit Kennwort schützen
  decrypt   datei.pdf aus.pdf PASSWORT                 Kennwort ENTFERNEN (nur mit bekanntem Kennwort)
  fields    formular.pdf                               Formularfelder auflisten
  fill      formular.pdf aus.pdf werte.json            Formularfelder ausfüllen ({"Name": "Anna"})
"""
import argparse
import csv
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile


def die(msg, code=1):
    print(f"FEHLER: {msg}", file=sys.stderr)
    sys.exit(code)


def parse_pages(spec, total):
    if not spec:
        return list(range(total))
    out = []
    for part in str(spec).split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            a, b = int(a), int(b)
            out += [i - 1 for i in range(a, min(b, total) + 1)]
        else:
            n = int(part)
            if n < 1 or n > total:
                die(f"Seite {n} existiert nicht (1-{total})")
            out.append(n - 1)
    return out


def ensure_readable(path):
    """Bricht mit klarer Meldung ab, wenn Datei fehlt oder passwortgeschützt ist."""
    from pypdf import PdfReader
    if not os.path.exists(path):
        die(f"Datei nicht gefunden: {path}")
    try:
        if PdfReader(path).is_encrypted:
            die("PDF ist passwortgeschützt. Kennwort vom Nutzer erfragen (decrypt). Nicht umgehen.")
    except Exception as e:
        if isinstance(e, SystemExit):
            raise
        die(f"Keine gültige PDF-Datei: {type(e).__name__}")


def reader(path, password=None):
    from pypdf import PdfReader
    if not os.path.exists(path):
        die(f"Datei nicht gefunden: {path}")
    r = PdfReader(path)
    if r.is_encrypted:
        if not (password and r.decrypt(password)):
            die("PDF ist passwortgeschützt. Kennwort vom Nutzer erfragen. Nicht umgehen.")
    return r


# ------------------------------------------------------------------ lesen
def cmd_info(a):
    from pypdf import PdfReader
    r = PdfReader(a.file)
    print(f"Datei: {a.file}")
    print(f"Verschlüsselt: {r.is_encrypted}")
    if r.is_encrypted:
        return
    print(f"Seiten: {len(r.pages)}")
    m = r.metadata
    if m:
        for k in ("title", "author", "subject", "creator", "producer"):
            v = getattr(m, k, None)
            if v:
                print(f"{k}: {v}")
    p0 = r.pages[0]
    w, h = float(p0.mediabox.width), float(p0.mediabox.height)
    print(f"Seitengröße Seite 1: {w/72*25.4:.0f} x {h/72*25.4:.0f} mm")
    try:
        fields = r.get_fields()
        print(f"Formularfelder: {len(fields) if fields else 0}")
    except Exception:
        pass
    with_text = 0
    sample = list(range(min(len(r.pages), 5)))
    for i in sample:
        if (r.pages[i].extract_text() or "").strip():
            with_text += 1
    kind = "Text-PDF" if with_text == len(sample) else ("Scan (kein Text, OCR nötig)" if with_text == 0 else "gemischt")
    print(f"Typ (Stichprobe {len(sample)} Seiten): {kind}")


def cmd_text(a):
    ensure_readable(a.file)
    if a.layout and shutil.which("pdftotext"):
        args = ["pdftotext", "-layout"]
        if a.pages:
            pg = parse_pages(a.pages, 10**6)
            args += ["-f", str(min(pg) + 1), "-l", str(max(pg) + 1)]
        subprocess.run(args + [a.file, "-"], check=True)
        return
    import pdfplumber
    with pdfplumber.open(a.file) as pdf:
        for i in parse_pages(a.pages, len(pdf.pages)):
            t = (pdf.pages[i].extract_text() or "").strip()
            print(f"--- Seite {i+1} ---\n{t if t else '(kein Text: Scan? dann ocr verwenden)'}\n")


def cmd_tables(a):
    ensure_readable(a.file)
    import pdfplumber
    found = []
    with pdfplumber.open(a.file) as pdf:
        for i in parse_pages(a.pages, len(pdf.pages)):
            for j, t in enumerate(pdf.pages[i].extract_tables() or [], 1):
                if t and len(t) > 1:
                    found.append((i + 1, j, t))
    if not found:
        die("Keine Tabellen gefunden (Scan? zuerst ocr. Tabelle ohne Linien? dann text --layout)", 2)
    if a.out.lower().endswith(".xlsx"):
        import openpyxl
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        for pg, j, t in found:
            ws = wb.create_sheet(f"S{pg}_T{j}")
            for row in t:
                ws.append(["" if c is None else str(c).replace("\n", " ") for c in row])
        wb.save(a.out)
    else:
        os.makedirs(a.out, exist_ok=True)
        for pg, j, t in found:
            with open(os.path.join(a.out, f"seite{pg}_tabelle{j}.csv"), "w", newline="", encoding="utf-8-sig") as f:
                csv.writer(f, delimiter=";").writerows([["" if c is None else str(c).replace("\n", " ") for c in r] for r in t])
    print(f"OK: {len(found)} Tabelle(n) -> {a.out}. Zahlen und Zellgrenzen bitte stichprobenartig prüfen.")


# ------------------------------------------------------------------ Seiten bearbeiten
def cmd_merge(a):
    from pypdf import PdfWriter
    w = PdfWriter()
    for f in a.files:
        for p in reader(f).pages:
            w.add_page(p)
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {a.out} ({len(w.pages)} Seiten aus {len(a.files)} Dateien)")


def cmd_split(a):
    from pypdf import PdfWriter
    r = reader(a.file)
    os.makedirs(a.out, exist_ok=True)
    for i, p in enumerate(r.pages, 1):
        w = PdfWriter()
        w.add_page(p)
        with open(os.path.join(a.out, f"seite_{i:03d}.pdf"), "wb") as fh:
            w.write(fh)
    print(f"OK: {len(r.pages)} Dateien in {a.out}")


def cmd_extract(a):
    from pypdf import PdfWriter
    r = reader(a.file)
    w = PdfWriter()
    for i in parse_pages(a.pages, len(r.pages)):
        w.add_page(r.pages[i])
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {a.out} ({len(w.pages)} Seiten)")


def cmd_rotate(a):
    from pypdf import PdfWriter
    if a.degrees not in (90, 180, 270):
        die("Grad muss 90, 180 oder 270 sein")
    r = reader(a.file)
    sel = set(parse_pages(a.pages, len(r.pages)))
    w = PdfWriter()
    for i, p in enumerate(r.pages):
        if i in sel:
            p.rotate(a.degrees)
        w.add_page(p)
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {len(sel)} Seite(n) um {a.degrees} Grad gedreht")


def cmd_images(a):
    ensure_readable(a.file)
    if not shutil.which("pdfimages"):
        die("pdfimages (poppler-utils) fehlt")
    os.makedirs(a.out, exist_ok=True)
    subprocess.run(["pdfimages", "-all", a.file, os.path.join(a.out, "bild")], check=True)
    n = len(glob.glob(os.path.join(a.out, "bild-*")))
    print(f"OK: {n} Bild(er) in {a.out}")


def cmd_render(a):
    ensure_readable(a.file)
    if not shutil.which("pdftoppm"):
        die("pdftoppm (poppler-utils) fehlt")
    os.makedirs(a.out, exist_ok=True)
    args = ["pdftoppm", "-png", "-r", str(a.dpi)]
    if a.pages:
        pg = parse_pages(a.pages, 10**6)
        args += ["-f", str(min(pg) + 1), "-l", str(max(pg) + 1)]
    subprocess.run(args + [a.file, os.path.join(a.out, "seite")], check=True)
    for f in sorted(glob.glob(os.path.join(a.out, "seite-*.png"))):
        print(f)


# ------------------------------------------------------------------ OCR
def cmd_ocr(a):
    ensure_readable(a.file)
    import pdfplumber
    import pytesseract
    from pypdf import PdfReader, PdfWriter
    import io
    tmp = tempfile.mkdtemp()
    want_pdf = a.out.lower().endswith(".pdf")
    texts, writer = [], PdfWriter()
    with pdfplumber.open(a.file) as pdf:
        for i in parse_pages(a.pages, len(pdf.pages)):
            img = pdf.pages[i].to_image(resolution=a.dpi).original
            if want_pdf:
                data = pytesseract.image_to_pdf_or_hocr(img, lang=a.lang, extension="pdf")
                for p in PdfReader(io.BytesIO(data)).pages:
                    writer.add_page(p)
            else:
                texts.append(f"--- Seite {i+1} ---\n" + pytesseract.image_to_string(img, lang=a.lang))
    if want_pdf:
        with open(a.out, "wb") as fh:
            writer.write(fh)
    else:
        open(a.out, "w", encoding="utf-8").write("\n".join(texts))
    print(f"OK: {a.out}. OCR ist fehleranfällig: Zahlen, Namen, Beträge prüfen.")


# ------------------------------------------------------------------ erzeugen
def cmd_md2pdf(a):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import (ListFlowable, ListItem, PageBreak, Paragraph, Preformatted,
                                    SimpleDocTemplate, Spacer, Table, TableStyle)
    from xml.sax.saxutils import escape

    ss = getSampleStyleSheet()
    base = ParagraphStyle("b", parent=ss["Normal"], fontName="Helvetica", fontSize=10.5, leading=15, spaceAfter=6)
    hs = {n: ParagraphStyle(f"h{n}", parent=ss["Heading1"], fontName="Helvetica-Bold",
                            fontSize={1: 20, 2: 15, 3: 12.5}.get(n, 11), leading={1: 24, 2: 19, 3: 16}.get(n, 14),
                            textColor=colors.HexColor("#1F3A5F"), spaceBefore=12, spaceAfter=6) for n in range(1, 7)}
    th = ParagraphStyle("th", parent=base, textColor=colors.white, fontName="Helvetica-Bold")
    quote = ParagraphStyle("q", parent=base, leftIndent=18, textColor=colors.HexColor("#444444"), fontName="Helvetica-Oblique")
    code = ParagraphStyle("c", parent=ss["Code"], fontSize=8.5, leading=11, backColor=colors.HexColor("#F2F2F2"))

    def inline(t):
        t = escape(t)
        t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
        t = re.sub(r"(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)", r"<i>\1</i>", t)
        t = re.sub(r"`(.+?)`", r"<font name='Courier'>\1</font>", t)
        t = re.sub(r"\[(.+?)\]\((.+?)\)", r"<link href='\2' color='blue'>\1</link>", t)
        return t

    story, lines, i = [], open(a.input, encoding="utf-8").read().splitlines(), 0
    if a.title:
        story += [Paragraph(escape(a.title), hs[1]), Spacer(1, 6)]
    while i < len(lines):
        s = lines[i].strip()
        if not s:
            i += 1
            continue
        if s.startswith("```"):
            i += 1
            buf = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            story += [Preformatted("\n".join(buf), code), Spacer(1, 6)]
            continue
        if s in ("---", "\\pagebreak"):
            story.append(PageBreak())
            i += 1
            continue
        m = re.match(r"^(#{1,6})\s+(.*)", s)
        if m:
            story.append(Paragraph(inline(m.group(2)), hs[len(m.group(1))]))
            i += 1
            continue
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                ln = lines[i].strip()
                if not re.match(r"^\|?\s*:?-{2,}", ln):
                    st = th if not rows else base
                    rows.append([Paragraph(inline(c.strip()), st) for c in ln.strip("|").split("|")])
                i += 1
            if rows:
                n = max(len(r) for r in rows)
                rows = [r + [Paragraph("", base)] * (n - len(r)) for r in rows]
                t = Table(rows, repeatRows=1)
                t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1F3A5F")),
                                       ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#BFBFBF")),
                                       ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                       ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#EEF2F7")])]))
                story += [t, Spacer(1, 8)]
            continue
        if s.startswith(">"):
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip().lstrip(">").strip())
                i += 1
            story.append(Paragraph(inline(" ".join(buf)), quote))
            continue
        if re.match(r"^([-*+]|\d+[.)])\s+", s):
            ordered = s[0].isdigit()
            items = []
            while i < len(lines) and re.match(r"^\s*([-*+]|\d+[.)])\s+", lines[i]) \
                    and (re.match(r"^\s*\d", lines[i]) is not None) == ordered:
                items.append(ListItem(Paragraph(inline(re.sub(r"^\s*([-*+]|\d+[.)])\s+", "", lines[i])), base)))
                i += 1
            story += [ListFlowable(items, bulletType="1" if ordered else "bullet", leftIndent=14, bulletFontSize=10.5, bulletFontName="Helvetica"), Spacer(1, 4)]
            continue
        buf = [s]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{1,6}\s|[-*+]\s|\d+[.)]\s|\||>|```|---$)", lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        story.append(Paragraph(inline(" ".join(buf)), base))

    def footer(c, d):
        c.saveState()
        c.setFont("Helvetica", 9)
        c.setFillColor(colors.grey)
        c.drawCentredString(A4[0] / 2, 1.2 * cm, str(d.page))
        c.restoreState()

    doc = SimpleDocTemplate(a.out, pagesize=A4, leftMargin=2.3 * cm, rightMargin=2.3 * cm,
                            topMargin=2.2 * cm, bottomMargin=2.2 * cm, title=a.title or os.path.basename(a.input))
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print(f"OK: {a.out}. Hinweis: Standardschrift deckt Latein-1 ab (ä ö ü ß €). Exotische Zeichen können fehlen.")


def cmd_watermark(a):
    from pypdf import PdfReader, PdfWriter
    from reportlab.lib.colors import Color
    from reportlab.pdfgen import canvas
    import io
    r = reader(a.file)
    w = PdfWriter()
    for p in r.pages:
        pw, ph = float(p.mediabox.width), float(p.mediabox.height)
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=(pw, ph))
        c.saveState()
        c.setFillColor(Color(0.5, 0.5, 0.5, alpha=a.opacity))
        c.setFont("Helvetica-Bold", min(pw, ph) / 6)
        c.translate(pw / 2, ph / 2)
        c.rotate(45)
        c.drawCentredString(0, 0, a.text)
        c.restoreState()
        c.save()
        buf.seek(0)
        p.merge_page(PdfReader(buf).pages[0])
        w.add_page(p)
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {a.out}")


def cmd_encrypt(a):
    from pypdf import PdfWriter
    r = reader(a.file)
    w = PdfWriter()
    for p in r.pages:
        w.add_page(p)
    w.encrypt(a.password)
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {a.out} ist geschützt. Kennwort sicher aufbewahren, es ist nicht wiederherstellbar.")


def cmd_decrypt(a):
    from pypdf import PdfWriter
    r = reader(a.file, a.password)
    w = PdfWriter()
    for p in r.pages:
        w.add_page(p)
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {a.out} ohne Kennwort gespeichert")


# ------------------------------------------------------------------ Formulare
def cmd_fields(a):
    r = reader(a.file)
    f = r.get_fields()
    if not f:
        print("Keine ausfüllbaren Formularfelder (reines Layout-PDF). Dann Text per Overlay platzieren oder Nutzer fragen.")
        return
    for name, v in f.items():
        print(f"{name!r}: Typ={v.get('/FT')} Wert={v.get('/V')!r}" + (f" Optionen={v.get('/_States_')}" if v.get('/_States_') else ""))


def cmd_fill(a):
    from pypdf import PdfWriter
    values = json.load(open(a.values, encoding="utf-8"))
    r = reader(a.file)
    names = set((r.get_fields() or {}).keys())
    missing = [k for k in values if k not in names]
    if missing:
        die(f"Unbekannte Feldnamen: {missing}. Mit 'fields' die genauen Namen ansehen.", 2)
    w = PdfWriter()
    w.append(r)
    for page in w.pages:
        w.update_page_form_field_values(page, {k: v for k, v in values.items()}, auto_regenerate=False)
    w.set_need_appearances_writer(True)
    with open(a.out, "wb") as fh:
        w.write(fh)
    print(f"OK: {len(values)} Feld(er) gesetzt. Ergebnis mit 'render' ansehen und prüfen.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)

    def add(name, fn, *args, **opts):
        p = sp.add_parser(name)
        for arg in args:
            p.add_argument(arg)
        for flag, kw in opts.items():
            p.add_argument("--" + flag.replace("_", "-"), **kw)
        p.set_defaults(fn=fn)
        return p

    add("info", cmd_info, "file")
    add("text", cmd_text, "file", pages={}, layout={"action": "store_true"})
    add("tables", cmd_tables, "file", "out", pages={})
    p = add("merge", cmd_merge, "out")
    p.add_argument("files", nargs="+")
    add("split", cmd_split, "file", "out")
    add("extract", cmd_extract, "file", "out", "pages")
    p = add("rotate", cmd_rotate, "file", "out", pages={})
    p.add_argument("degrees", type=int)
    add("images", cmd_images, "file", "out")
    add("render", cmd_render, "file", "out", dpi={"type": int, "default": 100}, pages={})
    add("ocr", cmd_ocr, "file", "out", lang={"default": "deu+eng"}, dpi={"type": int, "default": 200}, pages={})
    add("md2pdf", cmd_md2pdf, "input", "out", title={"default": ""})
    p = add("watermark", cmd_watermark, "file", "out", "text", opacity={"type": float, "default": 0.15})
    add("encrypt", cmd_encrypt, "file", "out", "password")
    add("decrypt", cmd_decrypt, "file", "out", "password")
    add("fields", cmd_fields, "file")
    add("fill", cmd_fill, "file", "out", "values")

    a = ap.parse_args()
    a.__dict__.setdefault("pages", None)
    a.fn(a)


if __name__ == "__main__":
    main()
