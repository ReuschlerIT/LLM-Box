---
name: office-docx-xml
description: Track Word changes and add comments via XML. Load only when redlining or real comments are requested.
---

Goal: Make changes in a .docx trackable (track changes) or insert comments when the user explicitly asks for it. `python-docx` cannot do either directly.

1. Requirements
- Load only when the user explicitly asks for **tracked changes** (redlining) or **comments**. Otherwise the skill office-docx is enough.
- The LLM Box ships the scripts `docx_replace.py` and `preview.py` (see office-docx).

2. Editing the XML
A `.docx` is a ZIP with XML. Procedure:
```bash
mkdir ent && cd ent && unzip -q ../datei.docx
# edit: word/document.xml (do not reformat or indent!)
zip -XrD ../neu.docx .
```

3. Why text is "not found" in XML
Word splits text into many `<w:r>` sections (runs). A visible word may be in two parts in the XML. First merge neighbouring runs with the same formatting (or use `docx_replace.py` if no tracking is needed).

4. Tracking changes (redlining)
- Insertion: `<w:ins w:id="1" w:author="Name" w:date="2026-11-10T10:00:00Z"><w:r><w:t>neuer Text</w:t></w:r></w:ins>`
- Deletion: `<w:del w:id="2" w:author="Name" w:date="..."><w:r><w:delText>alter Text</w:delText></w:r></w:del>` (inside a deletion block the text element is called **`w:delText`**, not `w:t`)
- Every `w:id` unique in the document.
- Mark only text that really changed, leave the rest untouched.
- Accept all changes (clean copy): `soffice` or Word; with pandoc: `pandoc --track-changes=accept`.

5. Comments
They need several linked files (`comments.xml`, relationships, content types) and the markers `<w:commentRangeStart/>`, `<w:commentRangeEnd/>`, `<w:commentReference/>` in the text. Error-prone. If the user does not need real comments, deliver a list of "remarks" at the end of the document or in the answer instead, and say so.

6. Checking
After every XML change open the file with `python-docx` (`docx.Document("neu.docx")`) and render it with `preview.py`. If either does not open, the XML is broken: restore the previous version.

Wrap-up: Say what was entered as a change or comment, whether the file opens and renders, and what (e.g. real comments) was deliberately solved differently.
