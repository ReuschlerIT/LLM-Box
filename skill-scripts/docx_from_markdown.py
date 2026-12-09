#!/usr/bin/env python3
"""Erzeugt ein sauberes Word-Dokument (.docx) aus Markdown.

  python docx_from_markdown.py eingabe.md ausgabe.docx [--font Calibri] [--size 11]
                               [--page A4|Letter] [--landscape] [--title-page] [--toc]

Unterstützt: # bis ###### Überschriften, Absätze, **fett**, *kursiv*, `code`, [Text](url),
Aufzählungen (- / *) und Nummerierungen (1.) auch verschachtelt (2 Leerzeichen je Ebene),
Markdown-Tabellen, > Zitate, ``` Codeblöcke, --- als Seitenumbruch (mit '\\pagebreak' gleichwertig),
Bilder ![Alt](pfad.png){width=10cm}, Fußnoten-freie Dokumente.
"""
import argparse
import os
import re
import sys

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

INLINE = re.compile(r"(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_|`[^`]+`|\[[^\]]+\]\([^)]+\))")


def add_hyperlink(paragraph, text, url):
    part = paragraph.part
    r_id = part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), r_id)
    r = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    st = OxmlElement("w:rStyle")
    st.set(qn("w:val"), "Hyperlink")
    rpr.append(st)
    col = OxmlElement("w:color")
    col.set(qn("w:val"), "0563C1")
    rpr.append(col)
    u = OxmlElement("w:u")
    u.set(qn("w:val"), "single")
    rpr.append(u)
    r.append(rpr)
    t = OxmlElement("w:t")
    t.text = text
    t.set(qn("xml:space"), "preserve")
    r.append(t)
    h.append(r)
    paragraph._p.append(h)


def add_inline(paragraph, text, mono_font="Consolas"):
    for part in INLINE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            paragraph.add_run(part[2:-2]).bold = True
        elif part.startswith("__") and part.endswith("__") and len(part) > 4:
            paragraph.add_run(part[2:-2]).bold = True
        elif part.startswith("`") and part.endswith("`"):
            r = paragraph.add_run(part[1:-1])
            r.font.name = mono_font
            r.font.size = Pt(9.5)
        elif part.startswith("[") and "](" in part and part.endswith(")"):
            label, url = part[1:-1].split("](", 1)
            add_hyperlink(paragraph, label, url)
        elif (part.startswith("*") and part.endswith("*")) or (part.startswith("_") and part.endswith("_")):
            paragraph.add_run(part[1:-1]).italic = True
        else:
            paragraph.add_run(part)


def shade(cell, hex_fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    tcPr.append(shd)


def add_toc(doc):
    p = doc.add_paragraph()
    run = p.add_run()
    for kind, txt in (("begin", None), (None, 'TOC \\o "1-3" \\h \\z \\u'), ("separate", None)):
        if kind:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), kind)
        else:
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = txt
        run._r.append(el)
    t = OxmlElement("w:t")
    t.text = "Inhaltsverzeichnis: In Word mit Rechtsklick > Felder aktualisieren füllen."
    run._r.append(t)
    el = OxmlElement("w:fldChar")
    el.set(qn("w:fldCharType"), "end")
    run._r.append(el)


def setup_styles(doc, font, size):
    st = doc.styles["Normal"]
    st.font.name = font
    st.element.rPr.rFonts.set(qn("w:eastAsia"), font)
    st.font.size = Pt(size)
    st.paragraph_format.space_after = Pt(6)
    st.paragraph_format.line_spacing = 1.15
    sizes = {1: 20, 2: 16, 3: 13, 4: 12, 5: 11, 6: 11}
    for lvl, sz in sizes.items():
        h = doc.styles[f"Heading {lvl}"]
        h.font.name = font
        h.element.rPr.rFonts.set(qn("w:ascii"), font)
        h.element.rPr.rFonts.set(qn("w:hAnsi"), font)
        h.font.size = Pt(sz)
        h.font.bold = True
        h.font.color.rgb = RGBColor(0x1F, 0x3A, 0x5F)
        h.paragraph_format.space_before = Pt(14 if lvl <= 2 else 10)
        h.paragraph_format.space_after = Pt(6)
        h.paragraph_format.keep_with_next = True
    t = doc.styles["Title"]
    t.font.name = font
    t.font.size = Pt(26)
    t.font.color.rgb = RGBColor(0x1F, 0x3A, 0x5F)


def parse_table(lines):
    rows = []
    for ln in lines:
        ln = ln.strip()
        if re.match(r"^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$", ln):
            continue
        cells = [c.strip() for c in ln.strip("|").split("|")]
        rows.append(cells)
    return rows


def build(md, out, font="Calibri", size=11, page="A4", landscape=False, title_page=False, toc=False, base=""):
    doc = Document()
    sec = doc.sections[0]
    if page.upper() == "A4":
        sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
    else:
        sec.page_width, sec.page_height = Cm(21.59), Cm(27.94)
    if landscape:
        sec.orientation = WD_ORIENT.LANDSCAPE
        sec.page_width, sec.page_height = sec.page_height, sec.page_width
    for side in ("left_margin", "right_margin"):
        setattr(sec, side, Cm(2.5))
    sec.top_margin = sec.bottom_margin = Cm(2.2)
    setup_styles(doc, font, size)

    lines = md.splitlines()
    i = 0
    first_h1 = True
    toc_done = False
    while i < len(lines):
        ln = lines[i]
        s = ln.strip()
        if not s:
            i += 1
            continue
        if s.startswith("```"):
            i += 1
            code = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            p = doc.add_paragraph()
            r = p.add_run("\n".join(code))
            r.font.name = "Consolas"
            r.font.size = Pt(9)
            p.paragraph_format.left_indent = Cm(0.5)
            pPr = p._p.get_or_add_pPr()
            shd = OxmlElement("w:shd")
            shd.set(qn("w:val"), "clear")
            shd.set(qn("w:fill"), "F2F2F2")
            pPr.append(shd)
            continue
        if s in ("---", "***", "\\pagebreak"):
            doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
            i += 1
            continue
        m = re.match(r"^(#{1,6})\s+(.*)$", s)
        if m:
            lvl, txt = len(m.group(1)), m.group(2).strip()
            if lvl == 1 and first_h1 and title_page:
                p = doc.add_paragraph(style="Title")
                add_inline(p, txt)
                first_h1 = False
                if toc and not toc_done:
                    add_toc(doc)
                    toc_done = True
            else:
                if lvl == 1:
                    first_h1 = False
                h = doc.add_heading(level=lvl)
                add_inline(h, txt)
            i += 1
            continue
        m = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)(\{width=([\d.]+)cm\})?", s)
        if m:
            path = m.group(2)
            if not os.path.isabs(path):
                path = os.path.join(base, path)
            if os.path.exists(path):
                doc.add_picture(path, width=Cm(float(m.group(4) or 14)))
                doc.paragraphs[-1].alignment = 1
                if m.group(1):
                    cap = doc.add_paragraph()
                    cap.alignment = 1
                    r = cap.add_run(m.group(1))
                    r.italic = True
                    r.font.size = Pt(9)
            else:
                doc.add_paragraph(f"[Bild fehlt: {path}]")
            i += 1
            continue
        if s.startswith("|"):
            tl = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                tl.append(lines[i])
                i += 1
            rows = parse_table(tl)
            if rows:
                ncols = max(len(r) for r in rows)
                t = doc.add_table(rows=len(rows), cols=ncols)
                t.style = "Table Grid"
                for ri, row in enumerate(rows):
                    for ci in range(ncols):
                        cell = t.cell(ri, ci)
                        cell.text = ""
                        par = cell.paragraphs[0]
                        add_inline(par, row[ci] if ci < len(row) else "")
                        par.paragraph_format.space_after = Pt(2)
                        if ri == 0:
                            for r in par.runs:
                                r.bold = True
                                r.font.color.rgb = RGBColor(255, 255, 255)
                            shade(cell, "1F3A5F")
                        elif ri % 2 == 0:
                            shade(cell, "EEF2F7")
                doc.add_paragraph()
            continue
        m = re.match(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$", ln)
        if m:
            indent = len(m.group(1).replace("\t", "  ")) // 2
            ordered = m.group(2)[0].isdigit()
            base_style = "List Number" if ordered else "List Bullet"
            style = base_style if indent == 0 else f"{base_style} {min(indent + 1, 3)}"
            p = doc.add_paragraph(style=style)
            add_inline(p, m.group(3))
            i += 1
            continue
        if s.startswith(">"):
            p = doc.add_paragraph()
            add_inline(p, s.lstrip("> ").strip())
            p.paragraph_format.left_indent = Cm(1)
            for r in p.runs:
                r.italic = True
            i += 1
            continue
        # Absatz: zusammenhängende Zeilen verbinden
        buf = [s]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{1,6}\s|[-*+]\s|\d+[.)]\s|\||>|```|!\[|---$)", lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        p = doc.add_paragraph()
        add_inline(p, " ".join(buf))

    # Seitenzahlen in der Fußzeile
    fp = sec.footer.paragraphs[0]
    fp.alignment = 1
    run = fp.add_run()
    for kind, txt in (("begin", None), (None, "PAGE"), ("end", None)):
        if kind:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), kind)
        else:
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = txt
        run._r.append(el)
    if toc:  # Word fragt beim Öffnen, ob Felder (Inhaltsverzeichnis) aktualisiert werden sollen
        st = doc.settings.element
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        st.append(uf)
    doc.save(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--font", default="Calibri")
    ap.add_argument("--size", type=float, default=11)
    ap.add_argument("--page", default="A4", choices=["A4", "Letter", "a4", "letter"])
    ap.add_argument("--landscape", action="store_true")
    ap.add_argument("--title-page", action="store_true", help="erste H1 als Titel formatieren")
    ap.add_argument("--toc", action="store_true", help="Inhaltsverzeichnis nach dem Titel einfügen")
    a = ap.parse_args()
    md = open(a.input, encoding="utf-8").read()
    build(md, a.output, a.font, a.size, a.page, a.landscape, a.title_page, a.toc, os.path.dirname(os.path.abspath(a.input)))
    print(f"OK: {a.output}")


if __name__ == "__main__":
    main()
