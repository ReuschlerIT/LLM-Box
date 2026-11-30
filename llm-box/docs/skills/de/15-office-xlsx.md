---
name: office-xlsx
description: Excel-Tabellen (.xlsx, .csv) erstellen, ändern, berechnen, prüfen. Laden bei Excel, xlsx, Formel, Tabelle, Kalkulation, CSV.
---

Ziel: Excel-Tabellen (.xlsx, .csv) erstellen, ändern, berechnen und prüfen, immer an einer Kopie.

Erst ansehen, dann ändern. Immer an einer **Kopie** arbeiten.

- Datei kennenlernen (Blätter, Formeln, Eingabebereiche): `python scripts/xlsx_inspect.py datei.xlsx`
- Inhalt lesen: `file-reader` (`read_any.py datei.xlsx --formulas`)
- Formeln neu berechnen, Fehler finden: `python scripts/xlsx_recalc.py datei.xlsx` (**Pflicht nach jeder Formel-Änderung**)
- Schöne Formatierung: `scripts/xlsx_helpers.py`
- Große Datenmengen auswerten: `pandas`
- Eigene Neuanlage oder Änderung: `openpyxl`

1. Voraussetzungen
- Die Skripte bringt die LLM Box mit; die Pfade in dieser Anleitung sind bereits vollständig und werden unverändert benutzt.
- Aufruf mit `python` (unter Windows, falls das nicht geht: `py`; Umgebung und Pakete: Skill python-umgebung).
- `pip install openpyxl pandas`; LibreOffice für `xlsx_recalc.py`.

2. Die 6 wichtigsten Regeln
a) **Formeln statt Zahlen.** `ws["B10"] = "=SUM(B2:B9)"`, nie das in Python berechnete Ergebnis eintragen. Die Tabelle muss weiterrechnen, wenn sich Eingaben ändern.
b) **Formeln immer englisch** und mit Komma als Trenner: `=SUM(A1:A5)`, `=IF(A1>0,"ja","nein")`, `=SUMIFS(...)`. **Nicht** `=SUMME(...)` und kein Semikolon. Excel zeigt sie auf Deutsch an, in der Datei steht Englisch.
c) **Nach jeder Änderung mit Formeln `xlsx_recalc.py` ausführen** und das JSON lesen. `errors_found` mit Zellenliste heißt: beheben und erneut. Nie liefern, solange Fehler gemeldet werden. Ohne Neuberechnung haben Formelzellen keinen Wert.
d) **Eine saubere Neuberechnung beweist nicht, dass die Formel stimmt.** Falsche Bereiche (`B2:B8` statt `B2:B9`) liefern zahlenreiche, aber falsche Ergebnisse. Zwei bis drei Zellen von Hand nachrechnen.
e) **Bestehende Datei = bestehende Konventionen.** Mit `xlsx_inspect.py` Eingabezellen (Füllfarbe), Zahlenformate und Aufbau erkennen. Nur dorthin schreiben, vorhandene Formeln nicht anfassen.
f) **Spezifikation wörtlich befolgen:** gewünschte Blattnamen, Spaltenüberschriften und Formeln genau so.

3. Formeln, die in LibreOffice (und damit in der Prüfung) funktionieren
- **Sicher:** `SUM, AVERAGE, COUNT, COUNTA, MIN, MAX, IF, IFERROR, AND, OR, SUMIF, SUMIFS, COUNTIF, COUNTIFS, AVERAGEIF, VLOOKUP, INDEX, MATCH, SUMPRODUCT, ROUND, TEXT, LEFT, RIGHT, MID, LEN, CONCATENATE, DATE, YEAR, MONTH, TODAY`.
- **Nur mit Vorsatz `_xlfn.`:** `_xlfn.TEXTJOIN`, `_xlfn.CONCAT`, `_xlfn.IFS`, `_xlfn.SWITCH`, `_xlfn.MAXIFS`, `_xlfn.MINIFS`. Ohne Vorsatz ergibt sich `#NAME?`.
- **Vermeiden:** `XLOOKUP, XMATCH, FILTER, SORT, UNIQUE, SEQUENCE`. Sie werden nicht zuverlässig berechnet. Stattdessen `INDEX`/`MATCH`, und Sortieren/Filtern in Python vor dem Schreiben.
- Blattname mit Leerzeichen in Formeln in Hochkommas: `='Mein Blatt'!B5`.
- Prozent als **Anteil** speichern: `0.19` mit Format `0.0%`, nicht `19`.

4. Neue Tabelle bauen (Muster)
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
Danach: `python scripts/xlsx_recalc.py umsatz.xlsx`.

- Annahmen (Steuersatz, Zinssatz) in **eigene beschriftete Zellen** legen und per Zelle referenzieren (`=B2*$F$1`), nie fest in Formeln.
- Jahre als Text (`"2026"`), sonst erscheint `2.026`.
- Zahlenformate: Währung `#,##0.00 €`, Datum `dd.mm.yyyy`, Prozent `0.0%`.
- Eine Tabelle, die der Nutzer **ausfüllen** soll: kurze Legende, welche Zellen Eingabe sind, und eine Beispielzeile mit realistischen Werten. Das nie in eine bestehende Datei einfügen.

5. Lesen, Werte, Formeln
- `openpyxl.load_workbook(p)` liefert **Formeln**; `load_workbook(p, data_only=True)` liefert **gespeicherte Werte**. Beides gleichzeitig geht nur mit zwei Ladungen.
- **Gefährlich:** Eine mit `data_only=True` geladene Arbeitsmappe nie speichern. Alle Formeln würden durch feste Werte ersetzt.
- Verbundene Zellen: nur in die linke obere Zelle schreiben.
- `.xlsm` (Makros): `load_workbook(p, keep_vba=True)`, sonst gehen die Makros verloren.
- Datei verknüpft mit anderer Datei (`[1]Blatt!A1`)? Verknüpfungen gehen beim Speichern verloren. Vorher dem Nutzer sagen.

6. CSV und Datenauswertung
```python
import pandas as pd
df = pd.read_csv("daten.csv", sep=";", decimal=",", encoding="utf-8-sig")   # deutsches CSV
df.to_excel("daten.xlsx", index=False)
df.groupby("Region")["Umsatz"].sum()
```
Deutsches CSV: `sep=";"` und `decimal=","`. Bei kaputten Umlauten `encoding="cp1252"` versuchen. Datum: `pd.to_datetime(df["Datum"], dayfirst=True)`.

Auswertungen (Summen, Gruppen, Ranglisten) **zeigen mit Zahlen aus den Daten**, nicht schätzen. Zeilenzahl vorher und nachher nennen ("812 Zeilen gelesen, 7 doppelte entfernt").

7. Diagramme
```python
from openpyxl.chart import BarChart, Reference
ch = BarChart(); ch.title = "Umsatz nach Region"
ch.add_data(Reference(ws, min_col=2, min_row=1, max_row=3), titles_from_data=True)
ch.set_categories(Reference(ws, min_col=1, min_row=2, max_row=3))
ws.add_chart(ch, "F2")
```
Mit `scripts/preview.py` als PNG ansehen, wenn möglich.

8. Fehler und was sie bedeuten
`#DIV/0!` Division durch 0 (mit `IFERROR` oder Prüfung) · `#NAME?` unbekannte Funktion/Name (englisch? `_xlfn.`?) · `#REF!` gelöschter Bezug · `#VALUE!` Text statt Zahl · `#N/A` Suche ohne Treffer.

Abschluss: Nenne Dateiname und Blätter, das Ergebnis von `xlsx_recalc.py` (Fehler: 0?), die von Hand nachgerechneten Zellen und getroffene Annahmen.
