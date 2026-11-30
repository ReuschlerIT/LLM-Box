"""Einfaches Langzeitgedächtnis für Agenten auf Basis von Strata (stratadb).

Aufbau:
  json  "mem:<id>"      -> ein Gedächtniseintrag (Text, Art, Tags, Zeit)
  json  "profile:<id>"  -> feste Fakten (zum Beispiel Nutzerpräferenzen)
  events "memory"       -> Protokoll aller Änderungen (append-only)

Benutzung:
  from agent_memory import Memory
  mem = Memory("./agent-data")
  mem.remember("Nutzer bevorzugt Deutsch", kind="preference", tags=["sprache"])
  mem.recall(tag="sprache")
  mem.close()
"""
import time
import uuid
import stratadb


class Memory:
    def __init__(self, path=None, cache=False):
        self.db = stratadb.open(cache=True) if cache else stratadb.open(path)

    # --- schreiben ---------------------------------------------------
    def remember(self, text, kind="fact", tags=None, importance=3):
        """Speichert einen Eintrag und gibt dessen ID zurück."""
        if not text or not text.strip():
            raise ValueError("text darf nicht leer sein")
        mid = uuid.uuid4().hex[:12]
        doc = {
            "id": mid,
            "text": text.strip(),
            "kind": kind,                 # fact | preference | task | decision
            "tags": sorted(set(tags or [])),
            "importance": int(importance),  # 1 (egal) bis 5 (sehr wichtig)
            "created": time.time(),
        }
        self.db.json.set(f"mem:{mid}", doc)
        self.db.events.append("memory.remember", {"id": mid, "kind": kind})
        return mid

    def set_profile(self, key, value):
        self.db.json.set(f"profile:{key}", {"key": key, "value": value})
        self.db.events.append("memory.profile", {"key": key})

    def forget(self, mid):
        """Löscht einen Eintrag. Das Ereignis bleibt im Protokoll."""
        existed = self.db.json.exists(f"mem:{mid}")
        if existed:
            self.db.json.delete(f"mem:{mid}")
            self.db.events.append("memory.forget", {"id": mid})
        return existed

    # --- lesen -------------------------------------------------------
    def all(self):
        out = []
        for key in self.db.json.keys(prefix="mem:").all():
            doc = self.db.json.get(key)
            if doc is not None:
                out.append(doc)
        return out

    def recall(self, tag=None, kind=None, contains=None, min_importance=1, limit=10):
        """Filtert Einträge; sortiert nach Wichtigkeit, dann Neuheit."""
        res = []
        for d in self.all():
            if tag and tag not in d["tags"]:
                continue
            if kind and d["kind"] != kind:
                continue
            if contains and contains.lower() not in d["text"].lower():
                continue
            if d["importance"] < min_importance:
                continue
            res.append(d)
        res.sort(key=lambda d: (d["importance"], d["created"]), reverse=True)
        return res[:limit]

    def profile(self, key):
        d = self.db.json.get(f"profile:{key}")
        return None if d is None else d["value"]

    def context_block(self, limit=8):
        """Kompakter Text für den Prompt (wenige Zeilen, spart Kontext)."""
        lines = [f"- [{d['kind']}] {d['text']}" for d in self.recall(limit=limit)]
        return "Bekannte Fakten:\n" + "\n".join(lines) if lines else ""

    def close(self):
        self.db.close()


if __name__ == "__main__":  # Selbsttest
    m = Memory(cache=True)
    a = m.remember("Nutzer bevorzugt Deutsch", kind="preference", tags=["sprache"], importance=5)
    m.remember("Projekt heißt Atlas", kind="fact", tags=["projekt"])
    assert m.recall(tag="sprache")[0]["id"] == a
    assert m.recall(contains="atlas")[0]["text"] == "Projekt heißt Atlas"
    m.set_profile("name", "Ada")
    assert m.profile("name") == "Ada"
    assert m.forget(a) is True and m.forget(a) is False
    print(m.context_block())
    print("OK")
    m.close()
