---
name: office-xlsx
description: Create, edit, calculate, check Excel spreadsheets (.xlsx, .csv). Load for Excel, xlsx, formula, table, budget, CSV.
---

Goal: Create, edit, calculate and check Excel spreadsheets (.xlsx, .csv), always working on a copy.

Look first, then change. Always work on a **copy**.

- Get to know the file (sheets, formulas, input areas): `python scripts/xlsx_inspect.py datei.xlsx`
- Read content: `file-reader` (`read_any.py datei.xlsx --formulas`)
- Recalculate formulas, find errors: `python scripts/xlsx_recalc.py datei.xlsx` (**mandatory after every formula change**)
- Nice formatting: `scripts/xlsx_helpers.py`
- Evaluate large amounts of data: `pandas`
- Own creation or change: `openpyxl`

1. Requirements
- The LLM Box ships the scripts; the paths in these instructions are already complete and are used unchanged.
- Call with `python` (on Windows, if that does not work: `py`; environment and packages: skill python-environment).
- `pip install openpyxl pandas`; LibreOffice for `xlsx_recalc.py`.

2. The 6 most important rules
a) **Formulas instead of numbers.** `ws["B10"] = "=SUM(B2:B9)"`, never enter the result calculated in Python. The table must keep calculating when inputs change.
b) **Formulas always in English** and with a comma as separator: `=SUM(A1:A5)`, `=IF(A1>0,"ja","nein")`, `=SUMIFS(...)`. **Not** `=SUMME(...)` and no semicolon. Excel displays them in the local language, the file contains English.
c) **After every change involving formulas run `xlsx_recalc.py`** and read the JSON. `errors_found` with a cell list means: fix and run again. Never deliver while errors are reported. Without recalculation, formula cells have no value.
d) **A clean recalculation does not prove the formula is right.** Wrong ranges (`B2:B8` instead of `B2:B9`) give plausible but wrong results. Check two or three cells by hand.
e) **Existing file = existing conventions.** Use `xlsx_inspect.py` to recognise input cells (fill colour), number formats and layout. Write only there, do not touch existing formulas.
f) **Follow the specification literally:** requested sheet names, column headings and formulas exactly so.

3. Formulas that work in LibreOffice (and therefore in the check)
- **Safe:** `SUM, AVERAGE, COUNT, COUNTA, MIN, MAX, IF, IFERROR, AND, OR, SUMIF, SUMIFS, COUNTIF, COUNTIFS, AVERAGEIF, VLOOKUP, INDEX, MATCH, SUMPRODUCT, ROUND, TEXT, LEFT, RIGHT, MID, LEN, CONCATENATE, DATE, YEAR, MONTH, TODAY`.
- **Only with the prefix `_xlfn.`:** `_xlfn.TEXTJOIN`, `_xlfn.CONCAT`, `_xlfn.IFS`, `_xlfn.SWITCH`, `_xlfn.MAXIFS`, `_xlfn.MINIFS`. Without the prefix you get `#NAME?`.
- **Avoid:** `XLOOKUP, XMATCH, FILTER, SORT, UNIQUE, SEQUENCE`. They are not calculated reliably. Use `INDEX`/`MATCH` instead, and sort/filter in Python before writing.
- Sheet names with spaces in formulas in single quotes: `='Mein Blatt'!B5`.
- Store percentages as a **fraction**: `0.19` with format `0.0%`, not `19`.

4. Building a new table (pattern)
```python
import sys; sys.path.insert(0, "scripts")
import openpyxl
from xlsx_helpers import style_header, autofit, number_formats

wb = openpyxl.Workbook()
ws = wb.active; ws.title = "Umsatz"
ws.append(["Region", "Netto", "MwSt", "Brutto"])
for i, (region, netto) in enumerate([("Nord", 100), ("Süd", 250.5)], start=2):
    ws.append([region, netto, f"=B{i}*0.19", f"=B{i}+C{i}"])
ws["A4"] = "Summe"; ws["B4"] = "=SUM(B2:B3)"; ws["D4"] = "=SUM(D2:D3)"
style_header(ws); autofit(ws)
number_formats(ws, {"B": "#,##0.00 €", "C": "#,##0.00 €", "D": "#,##0.00 €"})
wb.save("umsatz.xlsx")
```
Afterwards: `python scripts/xlsx_recalc.py umsatz.xlsx`.
- Put assumptions (tax rate, interest rate) in **their own labelled cells** and reference them by cell (`=B2*$F$1`), never hard-coded in formulas.
- Years as text (`"2026"`), otherwise `2.026` appears.
- Number formats: currency `#,##0.00 €`, date `dd.mm.yyyy`, percent `0.0%`.
- A table the user is supposed to **fill in**: short legend of which cells are input, and an example row with realistic values. Never insert that into an existing file.

5. Reading, values, formulas
- `openpyxl.load_workbook(p)` returns **formulas**; `load_workbook(p, data_only=True)` returns **stored values**. Both at once only works with two loads.
- **Dangerous:** never save a workbook loaded with `data_only=True`. All formulas would be replaced by fixed values.
- Merged cells: write only into the top-left cell.
- `.xlsm` (macros): `load_workbook(p, keep_vba=True)`, otherwise the macros are lost.
- File linked to another file (`[1]Blatt!A1`)? Links are lost on saving. Tell the user beforehand.

6. CSV and data analysis
```python
import pandas as pd
df = pd.read_csv("daten.csv", sep=";", decimal=",", encoding="utf-8-sig")   # German CSV
df.to_excel("daten.xlsx", index=False)
df.groupby("Region")["Umsatz"].sum()
```
German CSV: `sep=";"` and `decimal=","`. If umlauts are broken try `encoding="cp1252"`. Date: `pd.to_datetime(df["Datum"], dayfirst=True)`.

**Show** evaluations (sums, groups, rankings) **with numbers from the data**, do not estimate. State the row count before and after ("812 rows read, 7 duplicates removed").

7. Charts
```python
from openpyxl.chart import BarChart, Reference
ch = BarChart(); ch.title = "Umsatz nach Region"
ch.add_data(Reference(ws, min_col=2, min_row=1, max_row=3), titles_from_data=True)
ch.set_categories(Reference(ws, min_col=1, min_row=2, max_row=3))
ws.add_chart(ch, "F2")
```
View as a PNG with `scripts/preview.py` if possible.

8. Errors and what they mean
`#DIV/0!` division by 0 (use `IFERROR` or a check) · `#NAME?` unknown function/name (English? `_xlfn.`?) · `#REF!` deleted reference · `#VALUE!` text instead of number · `#N/A` lookup without a hit.

Wrap-up: Give file name and sheets, the result of `xlsx_recalc.py` (errors: 0?), the cells checked by hand and any assumptions made.
