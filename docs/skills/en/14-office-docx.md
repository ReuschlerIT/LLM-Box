---
name: office-docx
description: Create, edit, check Word documents (.docx). Load for Word, docx, letter, report, fill in a template, replace placeholders.
---

Goal: Create, edit and check Word documents (.docx), always working on a copy.

First use `file-reader` to read an existing document. Always edit a **copy**, never overwrite the original.

- New document from text: `scripts/docx_from_markdown.py` (Markdown in, .docx out)
- Replace text in an existing document: `scripts/docx_replace.py`
- Check the result: `scripts/preview.py` (PNG pages) and `file-reader`
- Own layout, images in specific places, special cases: `python-docx` directly (see below)
- Track changes, comments: load skill office-docx-xml (only when that is requested)

1. Requirements
- The LLM Box ships the scripts; the paths in these instructions are already complete and are used unchanged.
- Call with `python` (on Windows, if that does not work: `py`; environment and packages: skill python-environment).
- `pip install python-docx`; LibreOffice and `pdftoppm` (poppler) for the preview.

2. Creating a new document
a) Write the content as **Markdown** into a file (`#` headings, lists, tables, `**bold**`).
b) Convert:

```bash
python scripts/docx_from_markdown.py bericht.md bericht.docx --title-page --toc
python scripts/docx_from_markdown.py brief.md brief.docx --font Arial --size 11 --page A4
python scripts/docx_from_markdown.py breit.md breit.docx --landscape
```

Supported: headings 1-6, paragraphs, **bold**, *italic*, `code`, links, bullet and numbered lists (nested with 2 spaces), tables (coloured header row), quotes, code blocks, `---` as page break, images `![caption](bild.png){width=12cm}`, page numbers in the footer. Default is A4 (Germany), Calibri 11.

c) **Check** (do not skip):

```bash
python scripts/preview.py bericht.docx            # creates bericht_preview/seite-1.png ...
python scripts/read_any.py bericht.docx           # proofread the text once more (script of the file-reader skill)
```

If the model can look at images, check the PNGs: text cut off? Table too wide? Page break in the middle of a heading? Then fix it in the Markdown and generate again.

3. Replacing text in an existing document
```bash
python scripts/docx_replace.py vorlage.docx fertig.docx "{{NAME}}=>Anna Schneider" "{{DATUM}}=>10.11.2026"
python scripts/docx_replace.py vorlage.docx fertig.docx --map werte.json     # {"{{NAME}}": "Anna", ...}
python scripts/docx_replace.py vorlage.docx x.docx --dry-run "Firma Alt=>Firma Neu"   # only count
```
- Finds text across formatting boundaries too, in tables, headers and footers. The formatting of the first part is kept.
- The output names the **hits per term**. `0 x` means: not found. The exit code is then 2. Never claim something was replaced when 0 hits were reported.
- Afterwards check with `file-reader` that no placeholders such as `{{` or `[...]` are left.
- A replacement at the end may also repeat text that contains the search term (`Meier=>Meier GmbH`). The script prevents an endless loop.

4. python-docx directly (special cases)
```python
import docx
from docx.shared import Pt, Cm
d = docx.Document("vorlage.docx")                # open an existing file
for p in d.paragraphs:                           # paragraphs
    if p.text.startswith("Betreff"): ...
d.add_paragraph("Neuer Absatz", style="List Bullet")
t = d.tables[0]; t.cell(1, 2).text = "42"        # set a table cell
d.add_picture("logo.png", width=Cm(4))
d.save("neu.docx")
```
Rules:
- **Never `\n` in text** for new paragraphs. Use your own `add_paragraph`.
- **Never type `•` by hand.** Use the style `List Bullet` / `List Number`.
- Setting `cell.text` or `run.text` loses the formatting of that element. For replacements in running text prefer `docx_replace.py`.
- Convert `.doc` (old) first: `soffice --headless --convert-to docx datei.doc`.
- Numbered lists continue throughout the document. Two separate numberings are error-prone with `python-docx`. In the Markdown script they are numbered continuously via `List Number`. With several lists **number the steps in the text** ("Step 1: ...").

5. Quality rules for texts
- A **heading hierarchy** (H1 > H2 > H3), do not skip levels.
- Letters: sender, date, subject, salutation, text, closing. German numbers and dates (1.234,50 €, 10.11.2026).
- Tables: header row, no more than 6-7 columns in portrait. Otherwise `--landscape`.
- No invented facts, numbers or sources. Mark missing items as `[bitte ergänzen: ...]` and report them to the user.

Wrap-up: Give file name and location, page count, what was checked and what remains open (for example "update the table of contents once in Word: Word asks for it when opening").
