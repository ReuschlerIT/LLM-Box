---
name: office-pptx
description: Create, edit, check PowerPoint (.pptx). Load for PowerPoint, pptx, presentation, slides, talk, pitch deck.
---

Goal: Create, edit and check PowerPoint presentations (.pptx), always working on a copy.

Read an existing presentation first with `file-reader` (slide texts, notes, tables). Always work on a **copy**.

- New presentation: `scripts/pptx_from_outline.py gliederung.json ausgabe.pptx`
- Replace text in an existing file: `scripts/pptx_edit.py replace ...`
- Delete, move, copy, list slides: `scripts/pptx_edit.py delete / move / duplicate / list`
- View the result: `scripts/preview.py datei.pptx` (PNG per slide)

1. Requirements
- The LLM Box ships the scripts; the paths in these instructions are already complete and are used unchanged.
- Call with `python` (on Windows, if that does not work: `py`; environment and packages: skill python-environment).
- `pip install python-pptx pillow`; LibreOffice and `pdftoppm` (poppler) for the preview.

2. New presentation in 4 steps
a) **Plan**: audience, duration (about 1-2 minutes per slide), one key message per slide.
b) **Write the outline as JSON** (template below).
c) **Generate:** `python scripts/pptx_from_outline.py gliederung.json praesentation.pptx`. The script prints **WARNINGS** (too much text, titles too long, missing images). Fix them, generate again.
d) **View:** `python scripts/preview.py praesentation.pptx` and check the PNGs: text cut off? Overlap? Legible?

```json
{
  "title": "Quartalsbericht Q3 2026", "subtitle": "Vertrieb Nord", "author": "Anna Schneider",
  "theme": {"primary": "1F3A5F", "accent": "E07B39", "font": "Calibri"},
  "slides": [
    {"type": "bullets", "title": "Überblick",
     "items": ["Umsatz +12 %", {"text": "Neukunden", "sub": ["Nord: 14", "Süd: 9"]}],
     "notes": "Sprechertext für diese Folie"},
    {"type": "two_column", "title": "Chancen und Risiken",
     "left_title": "Chancen", "left": ["Neue Märkte"], "right_title": "Risiken", "right": ["Währung"]},
    {"type": "table", "title": "Kennzahlen", "columns": ["Region", "Umsatz"], "rows": [["Nord", "1.200"]]},
    {"type": "chart", "title": "Umsatz je Quartal", "chart": "bar",
     "categories": ["Q1", "Q2", "Q3"], "series": {"2025": [100, 120, 130], "2026": [110, 140, 160]}},
    {"type": "image", "title": "Standort", "path": "bild.png", "caption": "Abbildung: ...", "alt": "Beschreibung"},
    {"type": "section", "title": "Teil 2", "text": "Ausblick"},
    {"type": "quote", "text": "Zitat", "author": "Name"},
    {"type": "closing", "title": "Vielen Dank", "text": "Fragen?"}
  ]
}
```

Slide types: `bullets`, `two_column`, `table`, `chart` (`bar`, `hbar`, `line`, `pie`, `stacked`), `image`, `section`, `quote`, `closing`. The title slide is created from `title`/`subtitle`/`author`. Image paths are relative to the JSON file. Colours as hex **without** `#`.

3. Design rules (why: slides are read, not read aloud)
- **At most 5-6 lines per slide**, each shorter than about 10 words. Spread more text over two slides. The script warns from about 380 characters.
- **Title = statement** ("Revenue rose by 12 %") instead of topic ("Revenue").
- **Tables at most 8 rows and 5 columns.** Otherwise a chart or appendix.
- **Charts instead of rows of numbers** when showing a trend or comparison.
- Put detailed explanation in the **speaker notes** (`"notes"`), not on the slide.
- Every number and statement must come from the user's sources. **Invent nothing.** Mark missing items as "[to be added]" and ask.
- Images only if they exist. No invented paths.

4. Editing an existing presentation
```bash
python scripts/pptx_edit.py list alt.pptx                                   # slides with number and title
python scripts/pptx_edit.py replace alt.pptx neu.pptx "2025=>2026" "Firma A=>Firma B"
python scripts/pptx_edit.py replace alt.pptx x.pptx --dry-run "2025=>2026"  # only count
python scripts/pptx_edit.py delete alt.pptx neu.pptx 3 5                    # remove slides 3 and 5
python scripts/pptx_edit.py move alt.pptx neu.pptx 4 1                      # move slide 4 to the front
python scripts/pptx_edit.py duplicate alt.pptx neu.pptx 2                   # copy slide 2
```
- `replace` works in text boxes, tables, groups and **speaker notes**, the formatting is kept. It names the hits per term. **`0 x` = not found** (exit code 2). Never claim it was changed when 0 is reported.
- Order for several changes: first `delete`, then `move`, then `replace`. Slide **numbers** change after every deletion. Then run `list`.
- `duplicate` for slides with a chart/image: the copy shares the object with the original. Better to rebuild the slide.
- Templates (.potx) or corporate designs: open with `python-pptx` `Presentation("vorlage.pptx")`, use the existing layouts (`prs.slide_layouts`) and fill the placeholders. The template's design takes precedence over this script's default design.

5. python-pptx directly (special cases)
```python
from pptx import Presentation
prs = Presentation("alt.pptx")
slide = prs.slides[1]
for sh in slide.shapes:
    if sh.has_text_frame: print(sh.name, sh.text_frame.text)
slide.notes_slide.notes_text_frame.text = "Neue Notiz"
prs.save("neu.pptx")
```
- Positions in EMU (`Inches(1)`). A 16:9 slide = 13.333 x 7.5 inches. Objects outside the slide are not cut off but invisible.
- A text change via `.text =` removes the formatting of the runs. For replacements use `pptx_edit.py replace`.
- Animations and transitions are kept only in existing files, as long as the slides concerned are not regenerated. New slides have none.

Wrap-up: Give file name, slide count, warnings and how they were resolved, and what is still missing (e.g. images, number sources).
