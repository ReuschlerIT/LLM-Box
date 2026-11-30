---
name: pdf-tools
description: PDFs lesen, zusammenfügen, teilen, OCR, Formulare, erzeugen. Laden bei PDF, Scan, OCR, PDF zusammenführen, Tabelle aus PDF.
---

Ziel: PDF-Dateien lesen, auswerten, bearbeiten und erzeugen, ohne das Original zu verändern.

Zum **reinen Lesen** genügt auch `file-reader`.

1. Voraussetzungen
- Ein Werkzeug, viele Unterbefehle: `scripts/pdf_tools.py`. Die Skripte bringt die LLM Box mit; die Pfade in dieser Anleitung sind bereits vollständig und werden unverändert benutzt.
- Aufruf mit `python` (unter Windows, falls das nicht geht: `py`; Umgebung und Pakete: Skill python-umgebung).
- `pip install pypdf pdfplumber reportlab pytesseract pillow openpyxl`; `poppler-utils` (`pdftoppm`, `pdfimages`, `pdftotext`); `tesseract-ocr` und `tesseract-ocr-deu` für OCR.

2. Erst prüfen, dann arbeiten
```bash
python scripts/pdf_tools.py info datei.pdf
```
Zeigt Seitenzahl, Metadaten, Verschlüsselung und ob es ein **Text-PDF** oder ein **Scan** ist. Das entscheidet den Weg:
- **Text-PDF** → `text`, `tables`.
- **Scan** (kein Text) → zuerst `ocr`.
- **Passwortgeschützt** → Nutzer nach dem Kennwort fragen. Nicht umgehen oder raten.

3. Befehlsübersicht
- Text lesen: `text datei.pdf --pages 1-3` (mit `--layout` bleiben Spalten erhalten)
- Tabellen als Excel: `tables datei.pdf ausgabe.xlsx` (je Tabelle ein Blatt) oder `... ordner` für CSV
- Zusammenfügen: `merge gesamt.pdf a.pdf b.pdf c.pdf` (Reihenfolge wie angegeben)
- Jede Seite einzeln: `split datei.pdf ordner`
- Seiten herausziehen: `extract datei.pdf aus.pdf 1-3,7`
- Drehen: `rotate datei.pdf aus.pdf 90 --pages 2,4` (90, 180, 270)
- Bilder herausziehen: `images datei.pdf ordner`
- Seite ansehen: `render datei.pdf ordner --dpi 100 --pages 1` (PNG)
- Scan lesen: `ocr scan.pdf aus.txt` (Text) oder `ocr scan.pdf aus.pdf` (durchsuchbar)
- PDF aus Markdown: `md2pdf bericht.md bericht.pdf --title "Bericht"`
- Wasserzeichen: `watermark datei.pdf aus.pdf "ENTWURF" --opacity 0.15`
- Kennwort setzen: `encrypt datei.pdf aus.pdf KENNWORT`
- Kennwort entfernen: `decrypt datei.pdf aus.pdf KENNWORT` (nur mit bekanntem Kennwort)
- Formularfelder zeigen: `fields formular.pdf`
- Formular ausfüllen: `fill formular.pdf aus.pdf werte.json`

Seitenangaben sind **1-basiert**: `1-3,7` heißt Seiten 1, 2, 3 und 7. Das Original wird nie verändert. Ergebnisse gehen immer in eine neue Datei.

4. Wichtige Regeln
a) **Nach jeder Änderung prüfen:** `info` (Seitenzahl stimmt?) und bei Layout-Änderungen `render` und ansehen.
b) **OCR ist fehleranfällig.** Zahlen, Beträge, IBAN, Namen, ähnliche Zeichen (0/O, 1/l, 4711 → "4/711"). Bei wichtigen Werten dem Nutzer sagen "per OCR erkannt, bitte prüfen" und die Originalseite mit `render` zeigen oder vergleichen. OCR-Sprache: `--lang deu+eng` (Standard). Braucht `tesseract` mit deutschem Sprachpaket.
c) **Tabellenextraktion nur bei Tabellen mit erkennbaren Linien/Spalten.** Meldet `tables` nichts, mit `text --layout` versuchen. Ergebnis immer stichprobenartig mit dem Original vergleichen (verbundene Zellen und Seitenumbrüche in Tabellen verrutschen leicht).
d) **Formulare:** erst `fields` aufrufen und die **exakten Feldnamen** benutzen. Unbekannte Namen werden abgelehnt. Nach `fill` mit `render` kontrollieren. Hat das PDF keine Felder ("reines Layout"), kann man nicht einfach hineinschreiben. Nutzer informieren und Alternativen nennen (Text als Overlay platzieren oder Formular nachbauen).
e) **Unterschriften, Siegel, Zertifikate:** nie fälschen oder nachbilden. Digitale Signaturen gehen durch Bearbeiten verloren. Vorher warnen.
f) **Kennwörter** nie in Dateinamen, Protokolle oder Antworttexte schreiben, die jemand anderes sieht. Nach dem Setzen nicht wiederholen.
g) **Vertrauliche Dokumente** nur so weit zitieren, wie nötig.

5. PDF erzeugen
**Aus Markdown** (schnell, sauber): `md2pdf`. Unterstützt Überschriften, Absätze, fett/kursiv, Code, Links, Listen (nummeriert getrennt von Aufzählung), Tabellen (farbige Kopfzeile), Zitate, `---` als Seitenumbruch, Seitenzahlen. A4-Format.

Für **Word-Dokumente als PDF**: `.docx` mit `office-docx` bauen und mit LibreOffice umwandeln: `soffice --headless --convert-to pdf datei.docx`.

**Eigenes Layout mit reportlab** (Spezialfälle):
```python
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
ss = getSampleStyleSheet()
doc = SimpleDocTemplate("out.pdf", pagesize=A4)
doc.build([Paragraph("Titel", ss["Title"]), Spacer(1, 12), Paragraph("Text mit <b>fett</b>.", ss["Normal"])])
```
- **Nie** Unicode-Hoch-/Tiefstellung (², ₂) in reportlab-Standardschriften. Es erscheinen schwarze Kästchen. Stattdessen `x<super>2</super>` oder `H<sub>2</sub>O`.
- Standardschriften decken Latein-1 ab (ä, ö, ü, ß, €). Für andere Schriftzeichen (kyrillisch, griechisch, CJK) eine TTF-Schrift registrieren (`pdfmetrics.registerFont`).
- `<`, `>`, `&` in Texten für Paragraph escapen (`xml.sax.saxutils.escape`).

6. Typische Abläufe
- **"Fasse dieses PDF zusammen"**: `info` → `text` (bei Scan zuerst `ocr`) → abschnittsweise zusammenfassen (siehe `file-reader`).
- **"Gib mir die Tabelle als Excel"**: `tables` → mit `file-reader` die XLSX gegenlesen → bei Bedarf mit `office-xlsx` formatieren.
- **"Mach aus den drei PDFs eine Datei und lösche Seite 2"**: `merge` → `extract` mit den gewünschten Seiten (zum Beispiel `1,3-9`) → `info`.
- **"Mach das PDF durchsuchbar"**: `ocr scan.pdf durchsuchbar.pdf` → `text durchsuchbar.pdf` zur Stichprobe.

Abschluss: Nenne die Ausgabedatei, die Seitenzahl (`info`), was geprüft wurde und bei OCR den Hinweis „per OCR erkannt, bitte prüfen“.
