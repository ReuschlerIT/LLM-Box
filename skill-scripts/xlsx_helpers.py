"""Hilfsfunktionen für schöne Excel-Dateien mit openpyxl.

  from xlsx_helpers import style_header, autofit, number_formats, write_df
Siehe SKILL.md für Beispiele.
"""
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)


def style_header(ws, row=1, fill="1F3A5F", font_color="FFFFFF", font="Arial"):
    """Kopfzeile fett, farbig, Rahmen, Filter und fixierte Zeile."""
    for c in ws[row]:
        if c.value is None:
            continue
        c.font = Font(name=font, bold=True, color=font_color)
        c.fill = PatternFill("solid", fgColor=fill)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = BORDER
    ws.freeze_panes = ws.cell(row=row + 1, column=1)
    ws.auto_filter.ref = f"A{row}:{get_column_letter(ws.max_column)}{ws.max_row}"


def autofit(ws, min_width=8, max_width=60):
    """Spaltenbreite an Inhalt anpassen (Formeln zählen mit 12 Zeichen)."""
    widths = {}
    for row in ws.iter_rows():
        for c in row:
            if c.value is None:
                continue
            n = 12 if isinstance(c.value, str) and c.value.startswith("=") else len(str(c.value))
            widths[c.column_letter] = max(widths.get(c.column_letter, 0), n)
    for col, w in widths.items():
        ws.column_dimensions[col].width = max(min_width, min(max_width, w + 2))


def number_formats(ws, cols_to_fmt):
    """cols_to_fmt: {"B": "#,##0.00 €", "C": "0.0%", "D": "dd.mm.yyyy"} ab Zeile 2."""
    for col, fmt in cols_to_fmt.items():
        for c in ws[col][1:]:
            c.number_format = fmt


def write_df(ws, df, start_row=1, index=False):
    """pandas-DataFrame ins Blatt schreiben (Kopf + Zeilen)."""
    if index:
        df = df.reset_index()
    for j, name in enumerate(df.columns, 1):
        ws.cell(row=start_row, column=j, value=str(name))
    for i, row in enumerate(df.itertuples(index=False), start_row + 1):
        for j, val in enumerate(row, 1):
            ws.cell(row=i, column=j, value=None if val != val else val)  # NaN -> leer
