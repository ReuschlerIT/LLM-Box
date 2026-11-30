---
name: strata-structured-output
description: Reliable JSON and tool calling with Strata db.ai.chat: schema, repair, retry. Load for JSON schema, function calling, extraction.
---

Goal: Get reliable JSON and tool calling from models via Strata db.ai.chat: specify a schema, check the answer, retry in a targeted way.

Qwen3.8-Flash-Next has only 6B active parameters per token. It is fast and cheap, but follows complex format instructions less reliably than large models. Therefore: **specify a schema, check the answer, ask again specifically on error.**

1. Requirements
- Ready-made, tested module: `scripts/qwen_json.py`. The LLM Box ships the scripts; the paths in these instructions are already complete and are used unchanged. If it is missing, use the section "Direct call without the module".
- Call with `python` (on Windows, if that does not work: `py`; environment and packages: skill python-environment).
- `pip install stratadb`

2. Standard way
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
What `chat_json` does:
a) Puts the schema into the system prompt and (on the first attempt) passes it as `json_schema=` to the server.
b) Removes `<think>...</think>`, Markdown fences and text before/after the JSON.
c) Checks types, required fields, `enum`.
d) On error: tells the model the concrete problem and asks again (up to 2 times).
e) If the server does not support `json_schema`, it retries without.

3. Direct call without the module
```python
r = db.ai.chat("Hauptstadt von Frankreich und Einwohner?",
               model="openai:Qwen/Qwen3.8-Flash-Next",
               json_schema={"type": "object",
                            "properties": {"hauptstadt": {"type": "string"},
                                           "einwohner": {"type": "integer"}},
                            "required": ["hauptstadt", "einwohner"]})
import json; data = json.loads(r.content)
```
`r.content` is **text**. Always use `json.loads` and wrap it in `try/except`.

4. Tool calling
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
    args = json.loads(call["function"]["arguments"])   # arguments are JSON TEXT
```
`tool_choice="required"` forces a call; without it the model decides.

The procedure: model → `tool_calls` → **you** run the function → return the result as a message with `role: "tool"` and `tool_call_id` → model answers. Check the exact message form for results in `stratadb.agents_guide()` or the server documentation. Without Strata (your own HTTP code): skill llm-api-integration.

5. Checking what the server can do
```python
db.ai.capability("openai:Qwen/Qwen3.8-Flash-Next")
```
This shows what Strata assumes for the provider prefix (`supports_tools`, `supports_json_schema`). Whether **your server** (vLLM, SGLang, llama.cpp) really can do it depends on its start configuration. For tool calling the server often needs its own option. See the model card of Qwen3.8-Flash-Next. A short trial run is more reliable than assuming.

6. Tips for a small number of active parameters
a) **Few fields** per call (under about 8). Split large structures into several calls.
b) **`enum` instead of free text** where possible.
c) A short **example** in the prompt ("Example output: {...}").
d) **Low temperature** (0 to 0.3) for extraction.
e) No thinking mode needed for extraction. If the model outputs `<think>` blocks, `extract_json` removes them.
f) **Always validate** the result before it goes into the database. Only then `db.json.set(...)`.

7. Self-test
`python scripts/qwen_json.py` prints `OK` (runs without a model, with a stand-in).

Wrap-up: Give the schema, the number of retries and whether the answer passed the check.
