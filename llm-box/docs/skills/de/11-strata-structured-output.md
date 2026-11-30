---
name: strata-structured-output
description: Verlässliches JSON und Tool-Calling mit Strata db.ai.chat: Schema, Reparatur, Retry. Laden bei JSON-Schema, Function Calling, Extraktion.
---

Ziel: Verlässliches JSON und Tool-Calling von Modellen über Strata db.ai.chat erhalten: Schema vorgeben, Antwort prüfen, gezielt wiederholen.

Qwen3.8-Flash-Next hat nur 6B aktive Parameter pro Token. Es ist schnell und günstig, hält komplexe Formatvorgaben aber weniger zuverlässig als große Modelle. Deshalb: **Schema vorgeben, Antwort prüfen, bei Fehler gezielt nachfragen.**

1. Voraussetzungen
- Fertiges, getestetes Modul: `scripts/qwen_json.py`. Die Skripte bringt die LLM Box mit; die Pfade in dieser Anleitung sind bereits vollständig und werden unverändert benutzt. Fehlt es, nimm den Abschnitt „Direkter Aufruf ohne Modul“.
- Aufruf mit `python` (unter Windows, falls das nicht geht: `py`; Umgebung und Pakete: Skill python-umgebung).
- `pip install stratadb`

2. Standardweg
```python
import sys; sys.path.insert(0, "scripts")
from qwen_json import chat_json

schema = {"type": "object",
          "properties": {"name": {"type": "string"},
                         "betrag": {"type": "number"},
                         "kategorie": {"type": "string", "enum": ["miete", "essen", "sonstiges"]}},
          "required": ["name", "betrag", "kategorie"]}

daten = chat_json(db, "Extrahiere: 'Pizza bei Luigi, 12,50 Euro'", schema,
                  model="openai:Qwen/Qwen3.8-Flash-Next")
```

Was `chat_json` tut:
a) Schema in den System-Prompt und (beim ersten Versuch) als `json_schema=` an den Server.
b) Entfernt `<think>...</think>`, Markdown-Zäune und Text vor/nach dem JSON.
c) Prüft Typen, Pflichtfelder, `enum`.
d) Bei Fehler: nennt dem Modell das konkrete Problem und fragt erneut (bis zu 2 Mal).
e) Unterstützt der Server `json_schema` nicht, wird ohne wiederholt.

3. Direkter Aufruf ohne Modul
```python
r = db.ai.chat("Hauptstadt von Frankreich und Einwohner?",
               model="openai:Qwen/Qwen3.8-Flash-Next",
               json_schema={"type": "object",
                            "properties": {"hauptstadt": {"type": "string"},
                                           "einwohner": {"type": "integer"}},
                            "required": ["hauptstadt", "einwohner"]})
import json; data = json.loads(r.content)
```
`r.content` ist ein **Text**. Immer `json.loads` und in `try/except` einwickeln.

4. Tool-Calling
```python
tools = [{"type": "function", "function": {
    "name": "wetter",
    "description": "Wetter für eine Stadt abrufen",
    "parameters": {"type": "object",
                   "properties": {"stadt": {"type": "string"}},
                   "required": ["stadt"]}}}]

r = db.ai.chat("Wie ist das Wetter in Erfurt?", model="openai:Qwen/Qwen3.8-Flash-Next",
               tools=tools, tool_choice="required")
for call in r.tool_calls or []:
    name = call["function"]["name"]
    args = json.loads(call["function"]["arguments"])   # Argumente sind JSON-TEXT
```
`tool_choice="required"` erzwingt einen Aufruf, ohne Angabe entscheidet das Modell.

Der Ablauf: Modell → `tool_calls` → **du** führst die Funktion aus → Ergebnis als Nachricht mit `role: "tool"` und `tool_call_id` zurück → Modell antwortet. Die genaue Nachrichtenform für Ergebnisse bitte in `stratadb.agents_guide()` oder der Server-Doku prüfen. Ohne Strata (eigener HTTP-Code): Skill llm-api-anbinden.

5. Prüfen, was der Server kann
```python
db.ai.capability("openai:Qwen/Qwen3.8-Flash-Next")
```
Das zeigt, was Strata für das Anbieter-Präfix annimmt (`supports_tools`, `supports_json_schema`). Ob **dein Server** (vLLM, SGLang, llama.cpp) es wirklich kann, entscheidet dessen Start-Konfiguration. Für Tool-Calling braucht der Server oft eine eigene Option. Siehe Modellkarte von Qwen3.8-Flash-Next. Ein kurzer Probelauf ist verlässlicher als die Annahme.

6. Tipps für kleine aktive Parameterzahl
a) **Wenige Felder** pro Aufruf (unter etwa 8). Große Strukturen in mehrere Aufrufe teilen.
b) **`enum` statt Freitext** wo möglich.
c) Ein kurzes **Beispiel** im Prompt ("Beispielausgabe: {...}").
d) **Temperatur niedrig** (0 bis 0.3) für Extraktion.
e) Kein Denkmodus nötig für Extraktion. Falls das Modell `<think>`-Blöcke ausgibt, entfernt `extract_json` sie.
f) Ergebnis **immer validieren**, bevor es in die Datenbank geht. Danach erst `db.json.set(...)`.

7. Selbsttest
`python scripts/qwen_json.py` gibt `OK` aus (läuft ohne Modell, mit Attrappe).

Abschluss: Nenne das Schema, die Zahl der Wiederholungen und ob die Antwort die Prüfung bestanden hat.
