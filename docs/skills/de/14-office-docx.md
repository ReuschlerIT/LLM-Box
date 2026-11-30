---
name: office-docx
description: Word-Dokumente (.docx) erstellen, ändern, prüfen. Laden bei Word, docx, Brief, Bericht, Vorlage ausfüllen, Platzhalter ersetzen.
---

Ziel: Word-Dokumente (.docx) erstellen, ändern und prüfen, immer an einer Kopie.

Zuerst `file-reader` benutzen, um ein vorhandenes Dokument zu lesen. Immer eine **Kopie** bearbeiten, nie das Original überschreiben.

- Neues Dokument aus Text: `scripts/docx_from_markdown.py` (Markdown rein, .docx raus)
- Text in bestehendem Dokument ersetzen: `scripts/docx_replace.py`
- Ergebnis prüfen: `scripts/preview.py` (PNG-Seiten) und `file-reader`
- Eigenes Layout, Bilder an Stellen, Spezialfälle: `python-docx` direkt (siehe unten)
- Änderungen nachverfolgen, Kommentare: Skill office-docx-xml laden (nur wenn das verlangt ist)

1. Voraussetzungen
- Die Skripte bringt die LLM Box mit; die Pfade in dieser Anleitung sind bereits vollständig und werden unverändert benutzt.
- Aufruf mit `python` (unter Windows, falls das nicht geht: `py`; Umgebung und Pakete: Skill python-umgebung).
- `pip install python-docx`; LibreOffice und `pdftoppm` (poppler) für die Vorschau.

2. Neues Dokument erzeugen
a) Inhalt als **Markdown** in eine Datei schreiben (`#` Überschriften, Listen, Tabellen, `**fett**`).
b) Umwandeln:

```bash
python scripts/docx_from_markdown.py bericht.md bericht.docx --title-page --toc
python scripts/docx_from_markdown.py brief.md brief.docx --font Arial --size 11 --page A4
python scripts/docx_from_markdown.py breit.md breit.docx --landscape
```
Unterstützt: Überschriften 1-6, Absätze, **fett**, *kursiv*, `code`, Links, Aufzählungen und Nummerierungen (verschachtelt mit 2 Leerzeichen), Tabellen (Kopfzeile farbig), Zitate, Codeblöcke, `---` als Seitenumbruch, Bilder `![Bildunterschrift](bild.png){width=12cm}`, Seitenzahlen in der Fußzeile. Standard ist A4 (Deutschland), Calibri 11.

c) **Prüfen** (nicht überspringen):
```bash
python scripts/preview.py bericht.docx            # erzeugt bericht_preview/seite-1.png ...
python scripts/read_any.py bericht.docx           # Text noch einmal gegenlesen (Skript des Skills file-reader)
```
Kann das Modell Bilder ansehen, die PNGs prüfen: Text abgeschnitten? Tabelle zu breit? Seitenumbruch mitten in der Überschrift? Danach im Markdown beheben und neu erzeugen.

3. Text in bestehendem Dokument ersetzen
```bash
python scripts/docx_replace.py vorlage.docx fertig.docx "{{NAME}}=>Anna Schneider" "{{DATUM}}=>10.11.2026"
python scripts/docx_replace.py vorlage.docx fertig.docx --map werte.json     # {"{{NAME}}": "Anna", ...}
python scripts/docx_replace.py vorlage.docx x.docx --dry-run "Firma Alt=>Firma Neu"   # nur zählen
```
- Findet Text auch über Formatierungsgrenzen hinweg, in Tabellen, Kopf- und Fußzeilen. Die Formatierung des ersten Teils bleibt erhalten.
- Die Ausgabe nennt **Treffer pro Begriff**. `0 x` heißt: nicht gefunden. Der Exit-Code ist dann 2. Nie behaupten, etwas sei ersetzt, wenn 0 Treffer gemeldet wurden.
- Danach mit `file-reader` kontrollieren, dass keine Platzhalter wie `{{` oder `[...]` übrig sind.
- Eine Ersetzung am Ende kann auch Text wiederholen, der den Suchbegriff enthält (`Meier=>Meier GmbH`). Das Skript verhindert dabei eine Endlosschleife.

4. python-docx direkt (Spezialfälle)
```python
import docx
from docx.shared import Pt, Cm
d = docx.Document("vorlage.docx")                # bestehende Datei öffnen
for p in d.paragraphs:                           # Absätze
    if p.text.startswith("Betreff"): ...
d.add_paragraph("Neuer Absatz", style="List Bullet")
t = d.tables[0]; t.cell(1, 2).text = "42"        # Tabellenzelle setzen
d.add_picture("logo.png", width=Cm(4))
d.save("neu.docx")
```
Regeln:
- **Nie `\n` in Text** für neue Absätze. Eigene `add_paragraph` verwenden.
- **Nie `•` von Hand** tippen. Stil `List Bullet` / `List Number` verwenden.
- Beim Setzen von `cell.text` oder `run.text` geht die Formatierung dieses Elements verloren. Für Ersetzungen in Fließtext lieber `docx_replace.py`.
- `.doc` (alt) zuerst umwandeln: `soffice --headless --convert-to docx datei.doc`.
- Nummerierte Listen laufen im Dokument weiter. Zwei getrennte Nummerierungen sind mit `python-docx` fehleranfällig. Im Markdown-Skript sind sie über `List Number` durchgehend nummeriert. Bei mehreren Listen Schritte **im Text nummerieren** ("Schritt 1: ...").

5. Qualitätsregeln für Texte
- Eine **Überschriftenhierarchie** (H1 > H2 > H3), keine Ebenen überspringen.
- Briefe: Absender, Datum, Betreff, Anrede, Text, Gruß. Deutsche Zahlen und Daten (1.234,50 €, 10.11.2026).
- Tabellen: Kopfzeile, nicht mehr als 6-7 Spalten bei Hochformat. Sonst `--landscape`.
- Keine erfundenen Fakten, Zahlen oder Quellen. Fehlendes als `[bitte ergänzen: ...]` kennzeichnen und dem Nutzer melden.

Abschluss: Nenne Dateiname und Ort, Seitenzahl, was geprüft wurde und was offen bleibt (zum Beispiel „Inhaltsverzeichnis in Word einmal aktualisieren: beim Öffnen fragt Word danach“).
