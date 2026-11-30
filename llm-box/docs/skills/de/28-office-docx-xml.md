---
name: office-docx-xml
description: Word-Änderungen nachverfolgen (Track Changes) und Kommentare per XML. Laden nur, wenn Redlining oder echte Kommentare verlangt sind.
---

Ziel: Änderungen in einer .docx nachverfolgbar machen (Track Changes) oder Kommentare einfügen, wenn der Nutzer das ausdrücklich verlangt. `python-docx` kann beides nicht direkt.

1. Voraussetzungen
- Nur laden, wenn der Nutzer ausdrücklich **Änderungen nachverfolgen** (Redlining) oder **Kommentare** verlangt. Sonst reicht der Skill office-docx.
- Die Skripte `docx_replace.py` und `preview.py` bringt die LLM Box mit (siehe office-docx).

2. XML bearbeiten
Eine `.docx` ist ein ZIP mit XML. Vorgehen:
```bash
mkdir ent && cd ent && unzip -q ../datei.docx
# bearbeiten: word/document.xml (nicht umformatieren oder einrücken!)
zip -XrD ../neu.docx .
```

3. Warum Text in XML „nicht gefunden“ wird
Word zerlegt Text in viele `<w:r>`-Abschnitte (Runs). Ein sichtbares Wort kann im XML in zwei Teilen stehen. Erst benachbarte Runs mit gleicher Formatierung zusammenführen (oder `docx_replace.py` nutzen, falls keine Nachverfolgung nötig ist).

4. Änderungen nachverfolgen (Redlining)
- Einfügung: `<w:ins w:id="1" w:author="Name" w:date="2026-11-10T10:00:00Z"><w:r><w:t>neuer Text</w:t></w:r></w:ins>`
- Löschung: `<w:del w:id="2" w:author="Name" w:date="..."><w:r><w:delText>alter Text</w:delText></w:r></w:del>` (im Löschblock heißt das Textelement **`w:delText`**, nicht `w:t`)
- Jede `w:id` im Dokument eindeutig.
- Nur wirklich geänderten Text markieren, den Rest unangetastet lassen.
- Alle Änderungen übernehmen (saubere Kopie): `soffice` oder Word; mit pandoc: `pandoc --track-changes=accept`.

5. Kommentare
Sie brauchen mehrere verknüpfte Dateien (`comments.xml`, Beziehungen, Content-Types) und Markierungen `<w:commentRangeStart/>`, `<w:commentRangeEnd/>`, `<w:commentReference/>` im Text. Fehleranfällig. Wenn der Nutzer keine echten Kommentare braucht, stattdessen eine Liste „Anmerkungen“ am Ende des Dokuments oder in der Antwort liefern, und das sagen.

6. Prüfen
Nach jeder XML-Änderung die Datei mit `python-docx` öffnen (`docx.Document("neu.docx")`) und mit `preview.py` rendern. Öffnet eines von beiden nicht, ist das XML kaputt: vorherige Version wiederherstellen.

Abschluss: Nenne, was als Änderung oder Kommentar eingetragen wurde, ob die Datei sich öffnen und rendern lässt und was (z. B. echte Kommentare) bewusst anders gelöst wurde.
