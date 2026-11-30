---
name: office-pptx
description: PowerPoint (.pptx) erstellen, ändern, prüfen. Laden bei PowerPoint, pptx, Präsentation, Folien, Vortrag, Pitch Deck.
---

Ziel: PowerPoint-Präsentationen (.pptx) erstellen, ändern und prüfen, immer an einer Kopie.

Bestehende Präsentation zuerst mit `file-reader` lesen (Folientexte, Notizen, Tabellen). Immer an einer **Kopie** arbeiten.

- Neue Präsentation: `scripts/pptx_from_outline.py gliederung.json ausgabe.pptx`
- Text in bestehender Datei ersetzen: `scripts/pptx_edit.py replace ...`
- Folien löschen, verschieben, kopieren, auflisten: `scripts/pptx_edit.py delete / move / duplicate / list`
- Ergebnis ansehen: `scripts/preview.py datei.pptx` (PNG je Folie)

1. Voraussetzungen
- Die Skripte bringt die LLM Box mit; die Pfade in dieser Anleitung sind bereits vollständig und werden unverändert benutzt.
- Aufruf mit `python` (unter Windows, falls das nicht geht: `py`; Umgebung und Pakete: Skill python-umgebung).
- `pip install python-pptx pillow`; LibreOffice und `pdftoppm` (poppler) für die Vorschau.

2. Neue Präsentation in 4 Schritten
a) **Planen**: Zielgruppe, Dauer (ungefähr 1-2 Minuten pro Folie), eine Kernaussage pro Folie.
b) **Gliederung als JSON schreiben** (Vorlage unten).
c) **Erzeugen:** `python scripts/pptx_from_outline.py gliederung.json praesentation.pptx`. Das Skript gibt **WARNUNGEN** aus (zu viel Text, zu lange Titel, fehlende Bilder). Beheben, neu erzeugen.
d) **Ansehen:** `python scripts/preview.py praesentation.pptx` und die PNGs prüfen: Text abgeschnitten? Überlappung? Lesbar?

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

Folientypen: `bullets`, `two_column`, `table`, `chart` (`bar`, `hbar`, `line`, `pie`, `stacked`), `image`, `section`, `quote`, `closing`. Die Titelfolie entsteht aus `title`/`subtitle`/`author`. Bildpfade sind relativ zur JSON-Datei. Farben als Hex **ohne** `#`.

3. Gestaltungsregeln (warum: Folien werden gelesen, nicht vorgelesen)
- **Höchstens 5-6 Zeilen pro Folie**, jede kürzer als etwa 10 Wörter. Mehr Text auf zwei Folien verteilen. Das Skript warnt ab etwa 380 Zeichen.
- **Titel = Aussage** ("Umsatz stieg um 12 %") statt Thema ("Umsatz").
- **Tabellen höchstens 8 Zeilen und 5 Spalten.** Sonst Diagramm oder Anhang.
- **Diagramme statt Zahlenreihen**, wenn ein Verlauf oder Vergleich gezeigt wird.
- Ausführliche Erklärung in die **Sprechernotizen** (`"notes"`), nicht auf die Folie.
- Jede Zahl und Aussage muss aus den Quellen des Nutzers stammen. **Nichts erfinden.** Fehlendes als "[ergänzen]" markieren und nachfragen.
- Bilder nur, wenn sie vorhanden sind. Keine erfundenen Pfade.

4. Bestehende Präsentation bearbeiten
```bash
python scripts/pptx_edit.py list alt.pptx                                   # Folien mit Nummer und Titel
python scripts/pptx_edit.py replace alt.pptx neu.pptx "2025=>2026" "Firma A=>Firma B"
python scripts/pptx_edit.py replace alt.pptx x.pptx --dry-run "2025=>2026"  # nur zählen
python scripts/pptx_edit.py delete alt.pptx neu.pptx 3 5                    # Folien 3 und 5 entfernen
python scripts/pptx_edit.py move alt.pptx neu.pptx 4 1                      # Folie 4 nach vorne
python scripts/pptx_edit.py duplicate alt.pptx neu.pptx 2                   # Folie 2 kopieren
```
- `replace` arbeitet in Textfeldern, Tabellen, Gruppen und **Sprechernotizen**, die Formatierung bleibt. Es nennt Treffer je Begriff. **`0 x` = nicht gefunden** (Exit-Code 2). Nie behaupten, es sei geändert, wenn 0 gemeldet wird.
- Reihenfolge bei mehreren Änderungen: erst `delete`, dann `move`, dann `replace`. Folien**nummern** ändern sich nach jedem Löschen. Danach `list` ausführen.
- `duplicate` bei Folien mit Diagramm/Bild: Die Kopie teilt sich das Objekt mit dem Original. Besser Folie neu bauen.
- Vorlagen (.potx) oder Firmen-Designs: mit `python-pptx` `Presentation("vorlage.pptx")` öffnen, vorhandene Layouts nutzen (`prs.slide_layouts`) und Platzhalter befüllen. Das Design der Vorlage hat Vorrang vor dem Standarddesign dieses Skripts.

5. python-pptx direkt (Spezialfälle)
```python
from pptx import Presentation
prs = Presentation("alt.pptx")
slide = prs.slides[1]
for sh in slide.shapes:
    if sh.has_text_frame: print(sh.name, sh.text_frame.text)
slide.notes_slide.notes_text_frame.text = "Neue Notiz"
prs.save("neu.pptx")
```
- Positionen in EMU (`Inches(1)`). Folie 16:9 = 13,333 x 7,5 Zoll. Außerhalb der Folie liegende Objekte werden nicht abgeschnitten, sondern sind unsichtbar.
- Eine Textänderung über `.text =` entfernt die Formatierung der Runs. Für Ersetzungen `pptx_edit.py replace` nehmen.
- Animationen und Übergänge bleiben nur bei bestehenden Dateien erhalten, solange die betreffenden Folien nicht neu erzeugt werden. Neue Folien haben keine.

Abschluss: Nenne Dateiname, Folienzahl, Warnungen und wie sie gelöst wurden und was noch fehlt (z. B. Bilder, Zahlenquellen).
