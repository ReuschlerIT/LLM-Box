---
name: pdf-tools
description: Read, merge, split PDFs, OCR, forms, create PDFs. Load for PDF, scan, OCR, merge PDF, table from PDF.
---

Goal: Read, evaluate, edit and create PDF files without changing the original.

For **pure reading** `file-reader` is also enough.

1. Requirements
- One tool, many subcommands: `scripts/pdf_tools.py`. The LLM Box ships the scripts; the paths in these instructions are already complete and are used unchanged.
- Call with `python` (on Windows, if that does not work: `py`; environment and packages: skill python-environment).
- `pip install pypdf pdfplumber reportlab pytesseract pillow openpyxl`; `poppler-utils` (`pdftoppm`, `pdfimages`, `pdftotext`); `tesseract-ocr` and `tesseract-ocr-deu` for OCR.

2. Check first, then work
```bash
python scripts/pdf_tools.py info datei.pdf
```
Shows page count, metadata, encryption and whether it is a **text PDF** or a **scan**. That decides the route:
- **Text PDF** → `text`, `tables`.
- **Scan** (no text) → `ocr` first.
- **Password-protected** → ask the user for the password. Do not bypass or guess.

3. Command overview
- Read text: `text datei.pdf --pages 1-3` (with `--layout` columns are kept)
- Tables as Excel: `tables datei.pdf ausgabe.xlsx` (one sheet per table) or `... ordner` for CSV
- Merge: `merge gesamt.pdf a.pdf b.pdf c.pdf` (order as given)
- Each page separately: `split datei.pdf ordner`
- Extract pages: `extract datei.pdf aus.pdf 1-3,7`
- Rotate: `rotate datei.pdf aus.pdf 90 --pages 2,4` (90, 180, 270)
- Extract images: `images datei.pdf ordner`
- View a page: `render datei.pdf ordner --dpi 100 --pages 1` (PNG)
- Read a scan: `ocr scan.pdf aus.txt` (text) or `ocr scan.pdf aus.pdf` (searchable)
- PDF from Markdown: `md2pdf bericht.md bericht.pdf --title "Bericht"`
- Watermark: `watermark datei.pdf aus.pdf "ENTWURF" --opacity 0.15`
- Set a password: `encrypt datei.pdf aus.pdf KENNWORT`
- Remove a password: `decrypt datei.pdf aus.pdf KENNWORT` (only with a known password)
- Show form fields: `fields formular.pdf`
- Fill in a form: `fill formular.pdf aus.pdf werte.json`

Page ranges are **1-based**: `1-3,7` means pages 1, 2, 3 and 7. The original is never changed. Results always go into a new file.

4. Important rules
a) **Check after every change:** `info` (page count correct?) and, for layout changes, `render` and look at it.
b) **OCR is error-prone.** Numbers, amounts, IBAN, names, similar characters (0/O, 1/l, 4711 → "4/711"). For important values tell the user "recognised by OCR, please check" and show or compare the original page with `render`. OCR language: `--lang deu+eng` (default). Needs `tesseract` with the German language pack.
c) **Table extraction only for tables with recognisable lines/columns.** If `tables` reports nothing, try `text --layout`. Always compare the result with the original by spot checks (merged cells and page breaks inside tables easily shift).
d) **Forms:** call `fields` first and use the **exact field names**. Unknown names are rejected. Check with `render` after `fill`. If the PDF has no fields ("layout only"), you cannot simply write into it. Inform the user and name alternatives (place text as an overlay or rebuild the form).
e) **Signatures, seals, certificates:** never forge or imitate them. Digital signatures are lost by editing. Warn beforehand.
f) **Passwords:** never write them into file names, logs or answer texts that someone else sees. Do not repeat them after setting.
g) **Confidential documents:** quote only as far as necessary.

5. Creating PDFs
**From Markdown** (fast, clean): `md2pdf`. Supports headings, paragraphs, bold/italic, code, links, lists (numbered separate from bullets), tables (coloured header row), quotes, `---` as page break, page numbers. A4 format.

For **Word documents as PDF**: build the `.docx` with `office-docx` and convert with LibreOffice: `soffice --headless --convert-to pdf datei.docx`.

**Own layout with reportlab** (special cases):
```python
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
ss = getSampleStyleSheet()
doc = SimpleDocTemplate("out.pdf", pagesize=A4)
doc.build([Paragraph("Titel", ss["Title"]), Spacer(1, 12), Paragraph("Text mit <b>fett</b>.", ss["Normal"])])
```
- **Never** Unicode superscript/subscript (², ₂) in reportlab standard fonts. Black boxes appear. Use `x<super>2</super>` or `H<sub>2</sub>O` instead.
- Standard fonts cover Latin-1 (ä, ö, ü, ß, €). For other scripts (Cyrillic, Greek, CJK) register a TTF font (`pdfmetrics.registerFont`).
- Escape `<`, `>`, `&` in texts for Paragraph (`xml.sax.saxutils.escape`).

6. Typical workflows
- **"Summarise this PDF"**: `info` → `text` (for a scan `ocr` first) → summarise section by section (see `file-reader`).
- **"Give me the table as Excel"**: `tables` → check the XLSX with `file-reader` → format with `office-xlsx` if needed.
- **"Make one file from the three PDFs and delete page 2"**: `merge` → `extract` with the desired pages (for example `1,3-9`) → `info`.
- **"Make the PDF searchable"**: `ocr scan.pdf durchsuchbar.pdf` → `text durchsuchbar.pdf` as a spot check.

Wrap-up: Give the output file, the page count (`info`), what was checked and, for OCR, the note "recognised by OCR, please check".
