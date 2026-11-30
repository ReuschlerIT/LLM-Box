# Mitgelieferte Skills (Version 1.0.90)

28 Skills in Deutsch, Englisch und Französisch als normale `SKILL.md`-Dateien. Die LLM Box lädt sie aus `renderer/js/skills-lib.js`
(erzeugt aus diesen Dateien). Mit „SKILL.md importieren …“ lassen sie sich auch in anderen Programmen oder als eigene Kopie verwenden.

| Nr. | Gruppe | Skills |
|---|---|---|
| 01–12 | Strata | strata-basics, strata-v1-migration, strata-errors, strata-agent-memory, strata-rag-vectors, strata-knowledge-graph, strata-branch-sandbox, strata-time-travel, strata-audit-log, strata-local-qwen, strata-structured-output, strata-mcp-setup |
| 13–17, 28 | Dateien und Office | file-reader, office-docx, office-xlsx, office-pptx, pdf-tools, office-docx-xml |
| 18–22 | Entwicklung | git-arbeiten, python-umgebung, node-npm, wsl-grundlagen, android-sdk-wsl |
| 23–27 | KI-Entwicklung | lokaler-llm-server, llm-api-anbinden, prompt-testen, daten-vorbereiten, geheimnisse-sicherheit |

**Eigene Änderungen:** Datei in `de/`, `en/` und `fr/` bearbeiten, dann `python docs/skills/build-skills-lib.py` im Programmordner ausführen.
Die Skripte, auf die manche Skills verweisen (`scripts/NAME.py`), liegen in `skill-scripts/`. Die LLM Box kopiert sie beim Start in ihren
Datenordner und setzt beim Laden des Skills den vollen Pfad ein.
