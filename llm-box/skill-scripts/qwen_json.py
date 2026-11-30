"""Robuste JSON-Ausgabe von einem Modell über Strata (db.ai.chat).

Kleine Modelle liefern manchmal Markdown-Zäune, Denk-Blöcke oder Text vor/nach dem JSON.
chat_json() räumt auf, prüft gegen ein Schema und fragt bei Fehlern gezielt nach.

  from qwen_json import chat_json
  data = chat_json(db, "Hauptstadt und Einwohner von Frankreich?",
                   schema={"type":"object","properties":{"hauptstadt":{"type":"string"},
                           "einwohner":{"type":"integer"}},"required":["hauptstadt","einwohner"]},
                   model="openai:Qwen/Qwen3.8-Flash-Next")
"""
import json
import re

TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool,
         "array": list, "object": dict, "null": type(None)}


def extract_json(text):
    """Zieht das erste JSON-Objekt/-Array aus Text (entfernt Zäune und Denk-Blöcke)."""
    if text is None:
        raise ValueError("leere Antwort")
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S | re.I).strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, flags=re.S | re.I)
    if fence:
        text = fence.group(1).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # erstes ausbalanciertes {...} oder [...] suchen
    for open_c, close_c in (("{", "}"), ("[", "]")):
        start = text.find(open_c)
        while start != -1:
            depth = 0
            in_str = False
            esc = False
            for i in range(start, len(text)):
                ch = text[i]
                if in_str:
                    if esc:
                        esc = False
                    elif ch == "\\":
                        esc = True
                    elif ch == '"':
                        in_str = False
                    continue
                if ch == '"':
                    in_str = True
                elif ch == open_c:
                    depth += 1
                elif ch == close_c:
                    depth -= 1
                    if depth == 0:
                        try:
                            return json.loads(text[start:i + 1])
                        except json.JSONDecodeError:
                            break
            start = text.find(open_c, start + 1)
    raise ValueError("kein gültiges JSON gefunden")


def check_schema(data, schema, path="$"):
    """Kleine Schemaprüfung (type, required, properties, items, enum). Gibt Fehlerliste zurück."""
    errors = []
    t = schema.get("type")
    if t:
        py = TYPES.get(t)
        ok = isinstance(data, py) if py else True
        if t in ("integer", "number") and isinstance(data, bool):
            ok = False
        if not ok:
            return [f"{path}: erwartet {t}, erhalten {type(data).__name__}"]
    if "enum" in schema and data not in schema["enum"]:
        errors.append(f"{path}: Wert nicht in {schema['enum']}")
    if t == "object" and isinstance(data, dict):
        for key in schema.get("required", []):
            if key not in data:
                errors.append(f"{path}.{key}: fehlt")
        for key, sub in schema.get("properties", {}).items():
            if key in data:
                errors += check_schema(data[key], sub, f"{path}.{key}")
    if t == "array" and isinstance(data, list) and "items" in schema:
        for i, item in enumerate(data):
            errors += check_schema(item, schema["items"], f"{path}[{i}]")
    return errors


def chat_json(db, prompt, schema, model, retries=2, system=None, max_tokens=800, use_native_schema=True):
    """Fragt das Modell nach JSON gemäß Schema. Wiederholt gezielt bei Fehlern."""
    sys_msg = (system or "Du antwortest ausschließlich mit gültigem JSON.") + \
        " Keine Erklärungen, keine Markdown-Zäune. Schema: " + json.dumps(schema, ensure_ascii=False)
    messages = [{"role": "system", "content": sys_msg}, {"role": "user", "content": prompt}]
    last_problem = None
    for attempt in range(retries + 1):
        kwargs = {"model": model, "max_tokens": max_tokens}
        if use_native_schema and attempt == 0:
            kwargs["json_schema"] = schema
        try:
            r = db.ai.chat(messages, **kwargs)
        except Exception as e:  # Server unterstützt json_schema evtl. nicht -> ohne erneut
            if "json_schema" in kwargs and attempt == 0:
                kwargs.pop("json_schema")
                r = db.ai.chat(messages, **kwargs)
            else:
                raise
        try:
            data = extract_json(r.content)
            problems = check_schema(data, schema)
            if not problems:
                return data
            last_problem = "; ".join(problems[:5])
        except ValueError as e:
            last_problem = str(e)
        messages.append({"role": "assistant", "content": r.content or ""})
        messages.append({"role": "user", "content":
                         f"Das war ungültig ({last_problem}). Antworte NUR mit korrektem JSON nach dem Schema."})
    raise ValueError(f"Kein gültiges JSON nach {retries + 1} Versuchen: {last_problem}")


if __name__ == "__main__":  # Selbsttest ohne Modell
    assert extract_json('```json\n{"a": 1}\n```') == {"a": 1}
    assert extract_json('<think>hm</think> Hier: {"a": {"b": "}"}} Ende') == {"a": {"b": "}"}}
    assert extract_json("[1,2]") == [1, 2]
    sch = {"type": "object", "properties": {"n": {"type": "integer"}}, "required": ["n"]}
    assert check_schema({"n": 1}, sch) == []
    assert check_schema({"n": "x"}, sch) and check_schema({}, sch)

    class R:  # Attrappe
        def __init__(self, c): self.content = c
    class FakeAI:
        def __init__(self): self.antworten = ["Sorry, kein JSON", '```json\n{"n": "zwei"}\n```', '{"n": 3}']
        def chat(self, messages, **k): return R(self.antworten.pop(0))
    class FakeDB: ai = FakeAI()
    assert chat_json(FakeDB(), "x", sch, model="m", use_native_schema=False) == {"n": 3}
    print("OK")
