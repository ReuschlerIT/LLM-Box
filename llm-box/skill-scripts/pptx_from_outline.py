#!/usr/bin/env python3
"""Erzeugt eine PowerPoint-Präsentation (.pptx) aus einer JSON-Gliederung.

  python pptx_from_outline.py gliederung.json ausgabe.pptx

JSON-Aufbau (siehe SKILL.md für alle Folientypen):
{
  "title": "Titel", "subtitle": "Untertitel", "author": "Name",
  "theme": {"primary": "1F3A5F", "accent": "E07B39", "font": "Calibri"},
  "slides": [
    {"type": "bullets", "title": "Überblick", "items": ["Punkt", {"text": "Punkt", "sub": ["Unter"]}], "notes": "Sprechertext"},
    {"type": "two_column", "title": "Vergleich", "left_title": "A", "left": ["..."], "right_title": "B", "right": ["..."]},
    {"type": "table", "title": "Zahlen", "columns": ["Region", "Umsatz"], "rows": [["Nord", "100"]]},
    {"type": "chart", "title": "Umsatz", "chart": "bar", "categories": ["Q1","Q2"], "series": {"2025": [1,2], "2026": [2,3]}},
    {"type": "image", "title": "Foto", "path": "bild.png", "caption": "Quelle"},
    {"type": "section", "title": "Teil 2"}, {"type": "quote", "text": "...", "author": "..."},
    {"type": "closing", "title": "Danke", "text": "Fragen?"}
  ]
}
Folie 1 (Titelfolie) entsteht aus title/subtitle automatisch.
"""
import json
import os
import sys

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

W, H = Inches(13.333), Inches(7.5)
MARGIN = Inches(0.7)


def rgb(h):
    h = h.lstrip("#")
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


class Deck:
    def __init__(self, theme):
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = W, H
        self.primary = rgb(theme.get("primary", "1F3A5F"))
        self.accent = rgb(theme.get("accent", "E07B39"))
        self.font = theme.get("font", "Calibri")
        self.dark = rgb(theme.get("text", "222222"))
        self.light = rgb(theme.get("background", "FFFFFF"))
        self.warnings = []
        self.n = 0

    # -- Helfer -------------------------------------------------------
    def _slide(self, title_text, layout=5):
        s = self.prs.slides.add_slide(self.prs.slide_layouts[layout])  # 5 = nur Titel
        self.n += 1
        return s

    def _style_title(self, slide, text, color=None, size=32, top=Inches(0.45), height=Inches(1.0)):
        t = slide.shapes.title
        t.left, t.top, t.width, t.height = MARGIN, top, W - 2 * MARGIN, height
        tf = t.text_frame
        tf.text = text
        tf.word_wrap = True
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT
        r = p.runs[0]
        r.font.size = Pt(size if len(text) <= 45 else size - 6)
        r.font.bold = True
        r.font.name = self.font
        r.font.color.rgb = color or self.primary
        if len(text) > 80:
            self.warnings.append(f"Folie {self.n}: Titel sehr lang ({len(text)} Zeichen)")
        return t

    def _accent_bar(self, slide):
        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, MARGIN, Inches(1.45), Inches(1.2), Inches(0.07))
        bar.fill.solid()
        bar.fill.fore_color.rgb = self.accent
        bar.line.fill.background()

    def _footer(self, slide):
        tb = slide.shapes.add_textbox(W - Inches(1.4), H - Inches(0.5), Inches(0.9), Inches(0.3))
        tb.text_frame.word_wrap = True
        p = tb.text_frame.paragraphs[0]
        p.text = str(self.n)
        p.alignment = PP_ALIGN.RIGHT
        p.runs[0].font.size = Pt(11)
        p.runs[0].font.color.rgb = rgb("888888")
        p.runs[0].font.name = self.font

    def _notes(self, slide, notes):
        if notes:
            slide.notes_slide.notes_text_frame.text = notes

    def _bullets(self, slide, items, left, top, width, height, base=28):
        flat = []
        for it in items:
            if isinstance(it, dict):
                flat.append((it.get("text", ""), 0))
                for sub in it.get("sub", []):
                    flat.append((sub, 1))
            else:
                flat.append((str(it), 0))
        total = sum(len(t) for t, _ in flat)
        size = base
        if total > 380 or len(flat) > 8:
            size = base - 5
        if total > 600 or len(flat) > 11:
            size = base - 9
            self.warnings.append(f"Folie {self.n}: viel Text ({total} Zeichen, {len(flat)} Zeilen). Besser auf zwei Folien aufteilen")
        tb = slide.shapes.add_textbox(left, top, width, height)
        tf = tb.text_frame
        tf.word_wrap = True
        for i, (text, lvl) in enumerate(flat):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            bullet = "•" if lvl == 0 else "–"
            r = p.add_run()
            r.text = f"{bullet} {text}"
            r.font.size = Pt(size - 3 * lvl)
            r.font.name = self.font
            r.font.color.rgb = self.dark
            p.level = lvl
            p.space_after = Pt(12 if lvl == 0 else 4)
            p.alignment = PP_ALIGN.LEFT
            if lvl:
                p.level = 0
                pPr = p._p.get_or_add_pPr()
                pPr.set("marL", str(int(Inches(0.4))))
        return tb

    # -- Folientypen ---------------------------------------------------
    def title(self, d):
        s = self.prs.slides.add_slide(self.prs.slide_layouts[0])
        self.n += 1
        bg = s.background.fill
        bg.solid()
        bg.fore_color.rgb = self.primary
        t = s.shapes.title
        t.left, t.top, t.width, t.height = MARGIN, Inches(2.4), W - 2 * MARGIN, Inches(1.6)
        t.text_frame.text = d.get("title", "")
        t.text_frame.word_wrap = True
        p = t.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT
        r = p.runs[0]
        r.font.size = Pt(44 if len(d.get("title", "")) < 40 else 34)
        r.font.bold = True
        r.font.name = self.font
        r.font.color.rgb = rgb("FFFFFF")
        sub = s.placeholders[1]
        sub.left, sub.top, sub.width, sub.height = MARGIN, Inches(4.2), W - 2 * MARGIN, Inches(1.2)
        lines = [x for x in (d.get("subtitle"), d.get("author")) if x]
        sub.text_frame.text = "\n".join(lines)
        for p in sub.text_frame.paragraphs:
            p.alignment = PP_ALIGN.LEFT
            for r in p.runs:
                r.font.size = Pt(26)
                r.font.name = self.font
                r.font.color.rgb = rgb("DDE6F0")
        bar = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, MARGIN, Inches(4.05), Inches(1.5), Inches(0.08))
        bar.fill.solid()
        bar.fill.fore_color.rgb = self.accent
        bar.line.fill.background()
        self._notes(s, d.get("notes"))

    def section(self, d):
        s = self._slide(d.get("title", ""))
        bg = s.background.fill
        bg.solid()
        bg.fore_color.rgb = self.primary
        self._style_title(s, d.get("title", ""), rgb("FFFFFF"), 40, Inches(2.8), Inches(1.4))
        if d.get("text"):
            tb = s.shapes.add_textbox(MARGIN, Inches(4.3), W - 2 * MARGIN, Inches(1))
            tb.text_frame.word_wrap = True
            tb.text_frame.text = d["text"]
            tb.text_frame.paragraphs[0].alignment = PP_ALIGN.LEFT
            r = tb.text_frame.paragraphs[0].runs[0]
            r.font.size, r.font.name, r.font.color.rgb = Pt(26), self.font, rgb("DDE6F0")
        self._notes(s, d.get("notes"))

    def bullets(self, d):
        s = self._slide(d.get("title", ""))
        self._style_title(s, d.get("title", ""))
        self._accent_bar(s)
        self._bullets(s, d.get("items", []), MARGIN, Inches(1.8), W - 2 * MARGIN, Inches(5.0))
        self._footer(s)
        self._notes(s, d.get("notes"))

    def two_column(self, d):
        s = self._slide(d.get("title", ""))
        self._style_title(s, d.get("title", ""))
        self._accent_bar(s)
        colw = (W - 2 * MARGIN - Inches(0.5)) / 2
        for k, x in (("left", MARGIN), ("right", MARGIN + colw + Inches(0.5))):
            top = Inches(1.8)
            if d.get(f"{k}_title"):
                hb = s.shapes.add_textbox(x, top, colw, Inches(0.5))
                hb.text_frame.word_wrap = True
                hb.text_frame.text = d[f"{k}_title"]
                hb.text_frame.paragraphs[0].alignment = PP_ALIGN.LEFT
                r = hb.text_frame.paragraphs[0].runs[0]
                r.font.size, r.font.bold, r.font.name, r.font.color.rgb = Pt(28), True, self.font, self.accent
                top = Inches(2.4)
            self._bullets(s, d.get(k, []), x, top, colw, Inches(4.4), base=24)
        self._footer(s)
        self._notes(s, d.get("notes"))

    def table(self, d):
        s = self._slide(d.get("title", ""))
        self._style_title(s, d.get("title", ""))
        self._accent_bar(s)
        cols, rows = d.get("columns", []), d.get("rows", [])
        if len(rows) > 9:
            self.warnings.append(f"Folie {self.n}: Tabelle mit {len(rows)} Zeilen ist für eine Folie zu lang")
        shape = s.shapes.add_table(len(rows) + 1, len(cols), MARGIN, Inches(1.9), W - 2 * MARGIN, Inches(0.6) * (len(rows) + 1))
        tbl = shape.table
        fs = 22 if len(cols) <= 4 else 16
        for j, c in enumerate(cols):
            cell = tbl.cell(0, j)
            cell.text = str(c)
            cell.fill.solid()
            cell.fill.fore_color.rgb = self.primary
            r = cell.text_frame.paragraphs[0].runs[0]
            r.font.bold, r.font.size, r.font.name, r.font.color.rgb = True, Pt(fs), self.font, rgb("FFFFFF")
        for i, row in enumerate(rows, 1):
            for j in range(len(cols)):
                cell = tbl.cell(i, j)
                cell.text = str(row[j]) if j < len(row) else ""
                cell.fill.solid()
                cell.fill.fore_color.rgb = rgb("F2F5F9") if i % 2 == 0 else rgb("FFFFFF")
                for p in cell.text_frame.paragraphs:
                    for r in p.runs:
                        r.font.size, r.font.name, r.font.color.rgb = Pt(fs - 1), self.font, self.dark
        self._footer(s)
        self._notes(s, d.get("notes"))

    def chart(self, d):
        s = self._slide(d.get("title", ""))
        self._style_title(s, d.get("title", ""))
        self._accent_bar(s)
        cd = CategoryChartData()
        cd.categories = d.get("categories", [])
        for name, vals in d.get("series", {}).items():
            cd.add_series(name, vals)
        kind = {"bar": XL_CHART_TYPE.COLUMN_CLUSTERED, "hbar": XL_CHART_TYPE.BAR_CLUSTERED,
                "line": XL_CHART_TYPE.LINE_MARKERS, "pie": XL_CHART_TYPE.PIE,
                "stacked": XL_CHART_TYPE.COLUMN_STACKED}.get(d.get("chart", "bar"), XL_CHART_TYPE.COLUMN_CLUSTERED)
        gf = s.shapes.add_chart(kind, MARGIN, Inches(1.8), W - 2 * MARGIN, Inches(5.0), cd)
        ch = gf.chart
        ch.font.size = Pt(14)
        ch.font.name = self.font
        multi = len(d.get("series", {})) > 1 or d.get("chart") == "pie"
        ch.has_legend = multi
        if multi:
            ch.legend.position = XL_LEGEND_POSITION.BOTTOM
            ch.legend.include_in_layout = False
        if d.get("chart") != "pie":
            palette = [self.primary, self.accent, rgb("5B8DB8"), rgb("8FB996")]
            for i, ser in enumerate(ch.plots[0].series):
                ser.format.fill.solid()
                ser.format.fill.fore_color.rgb = palette[i % len(palette)]
                if d.get("chart") == "line":
                    ser.format.line.color.rgb = palette[i % len(palette)]
            ch.plots[0].has_data_labels = bool(d.get("labels", True)) and len(d.get("categories", [])) <= 8
        else:
            ch.plots[0].has_data_labels = True
        self._footer(s)
        self._notes(s, d.get("notes"))

    def image(self, d):
        s = self._slide(d.get("title", ""))
        self._style_title(s, d.get("title", ""))
        self._accent_bar(s)
        path = d.get("path", "")
        if not os.path.exists(path):
            self.warnings.append(f"Folie {self.n}: Bild nicht gefunden: {path}")
            tb = s.shapes.add_textbox(MARGIN, Inches(2.5), W - 2 * MARGIN, Inches(1))
            tb.text_frame.text = f"[Bild fehlt: {path}]"
        else:
            from PIL import Image
            iw, ih = Image.open(path).size
            maxw, maxh = W - 2 * MARGIN, Inches(4.6)
            scale = min(maxw / iw, maxh / ih)
            w, h = int(iw * scale), int(ih * scale)
            pic = s.shapes.add_picture(path, int((W - w) / 2), Inches(1.8), w, h)
            pic.name = d.get("alt", d.get("title", "Bild"))
            if d.get("caption"):
                tb = s.shapes.add_textbox(MARGIN, Inches(1.8) + h + Inches(0.1), W - 2 * MARGIN, Inches(0.4))
                tb.text_frame.word_wrap = True
                tb.text_frame.text = d["caption"]
                p = tb.text_frame.paragraphs[0]
                p.alignment = PP_ALIGN.CENTER
                p.runs[0].font.size, p.runs[0].font.italic, p.runs[0].font.name = Pt(13), True, self.font
        self._footer(s)
        self._notes(s, d.get("notes"))

    def quote(self, d):
        s = self._slide("")
        s.shapes.title.text = d.get("text", "")  # Platzhalter bleibt gefüllt (Gliederungsansicht)
        t = s.shapes.title
        t.left, t.top, t.width, t.height = Inches(1.5), Inches(2.0), W - Inches(3), Inches(3)
        t.text_frame.word_wrap = True
        p = t.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT
        r = p.runs[0]
        r.font.size, r.font.italic, r.font.name, r.font.color.rgb = Pt(32), True, self.font, self.primary
        if d.get("author"):
            tb = s.shapes.add_textbox(Inches(1.5), Inches(5.2), W - Inches(3), Inches(0.6))
            tb.text_frame.word_wrap = True
            tb.text_frame.text = "– " + d["author"]
            tb.text_frame.paragraphs[0].alignment = PP_ALIGN.LEFT
            r = tb.text_frame.paragraphs[0].runs[0]
            r.font.size, r.font.name, r.font.color.rgb = Pt(20), self.font, self.accent
        self._footer(s)
        self._notes(s, d.get("notes"))

    def closing(self, d):
        d = dict(d)
        d.setdefault("title", "Vielen Dank")
        self.section(d)

    def save(self, path, core):
        cp = self.prs.core_properties
        cp.title = core.get("title", "")
        cp.author = core.get("author", "")
        self.prs.save(path)


def build(spec, out):
    deck = Deck(spec.get("theme", {}))
    deck.title(spec)
    handlers = {"bullets": deck.bullets, "two_column": deck.two_column, "table": deck.table,
                "chart": deck.chart, "image": deck.image, "section": deck.section,
                "quote": deck.quote, "closing": deck.closing}
    for i, sl in enumerate(spec.get("slides", []), 2):
        kind = sl.get("type", "bullets")
        if kind not in handlers:
            deck.warnings.append(f"Folie {i}: unbekannter Typ {kind!r}, wie 'bullets' behandelt")
            kind = "bullets"
        handlers[kind](sl)
    deck.save(out, spec)
    return deck


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    os.chdir(os.path.dirname(os.path.abspath(sys.argv[1])))  # Bildpfade relativ zur JSON
    out = os.path.abspath(sys.argv[2]) if os.path.isabs(sys.argv[2]) else os.path.join(os.getcwd(), sys.argv[2]) if False else sys.argv[2]
    deck = build(spec, out)
    print(f"OK: {out} ({deck.n} Folien)")
    for w in deck.warnings:
        print("WARNUNG:", w)


if __name__ == "__main__":
    main()
