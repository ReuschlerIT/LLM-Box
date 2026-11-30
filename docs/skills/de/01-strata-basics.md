---
name: strata-basics
description: Strata-Datenbank (stratadb) öffnen, schließen, KV und JSON nutzen. Laden bei Strata, stratadb, db.kv, db.json, Daten lokal speichern.
---

Ziel: Eine Strata-Datenbank (stratadb) öffnen und Daten per Key-Value und JSON schreiben und lesen, ohne Methodennamen zu raten.

Strata ist eine **eingebettete** Datenbank wie SQLite: kein Server, kein Port. Fünf Bausteine in einer Datenbank: `kv`, `json`, `vectors`, `events`, `graphs`. Dazu `db.ai` für Modelle.

1. Erste Schritte (immer in dieser Reihenfolge)
a) Installiert? `pip install stratadb` (Python 3.9+, fertige Wheels; Umgebung einrichten: Skill python-umgebung).
b) Unsicher bei einer Methode? **Nicht raten.** Rufe `print(stratadb.agents_guide())` auf. Das ist die offizielle, versionsgenaue Anleitung.
c) Öffnen, benutzen, schließen.

2. Öffnen
```python
import stratadb

db = stratadb.open("./app-data")        # dauerhaft, wird angelegt falls nötig
db = stratadb.open(cache=True)          # nur im Speicher, nichts bleibt erhalten
db = stratadb.from_env()                # Pfad aus $STRATA_DB
with stratadb.open("./app-data") as db: # schließt automatisch
    ...
```

- `stratadb.open()` ohne Pfad und ohne `cache=True` wirft einen Fehler. Strata öffnet nie stillschweigend das aktuelle Verzeichnis.
- Immer `db.close()` aufrufen oder `with` benutzen.
- Wichtige Daten: `stratadb.open(pfad, durability="always")` sichert jeden Commit sofort. Standard (`"standard"`) kann bei hartem Absturz die letzten Schreibvorgänge verlieren.

3. Key-Value (`db.kv`)
```python
db.kv.put("greeting", "hello")
db.kv.get("greeting")            # b'hello'  (Bytes!)  -> .decode() für Text
db.kv.get("fehlt")               # None, wirft NICHT
db.kv.exists("greeting")         # True
db.kv.put_many({"a": "1", "b": "2"})
db.kv.get_many(["a", "b", "x"])  # [b'1', b'2', None]
db.kv.keys(prefix="user:").all() # Liste der Schlüssel
db.kv.count()
```

4. JSON-Dokumente (`db.json`)
```python
db.json.set("user:1", {"name": "Ada", "roles": ["admin"]})  # ganzes Dokument
db.json.set("user:1", "$.name", "Grace")                    # nur ein Feld per Pfad
db.json.get("user:1")            # {'name': 'Grace', 'roles': ['admin']}
db.json.get("user:1", "$.name")  # 'Grace'
db.json.get("fehlt")             # None
db.json.keys(prefix="user:").all()
```

Strukturierte Daten gehören in `db.json`, nicht als JSON-Text in `db.kv`.

5. Regeln und Fallen
- **Lesen gibt bei Fehltreffern `None`**, es wirft keinen Fehler. Immer auf `None` prüfen.
- `kv.get` liefert **Bytes**, `json.get` liefert fertige Python-Objekte.
- Jeder Schreibzugriff liefert eine **Quittung** (`receipt.commit.version`). Die wird für Zeitreisen gebraucht (Skill `strata-time-travel`).
- Mehrere Prozesse dürfen denselben Pfad öffnen (der erste ist Besitzer, die anderen verbinden sich). Besitzer-Handle nicht vorzeitig schließen.
- `db.state`, `db.kv_put`, `Strata.open` gibt es nicht mehr. Siehe Skill `strata-v1-migration`.
- Schlüssel-Namensschema: `typ:id` (zum Beispiel `user:1`, `note:2026-11-10`). So funktioniert `prefix=`.

6. Überprüfen
Nach dem Schreiben kurz zurücklesen und vergleichen:

```python
db.json.set("t:1", {"ok": True})
assert db.json.get("t:1") == {"ok": True}
```

7. Weitere Skills
Vektoren: `strata-rag-vectors` · Graph: `strata-knowledge-graph` · Protokoll: `strata-audit-log` · Branches: `strata-branch-sandbox` · Gedächtnis: `strata-agent-memory` · Fehler: `strata-errors`.

Abschluss: Nenne den Pfad der Datenbank, was geschrieben und zurückgelesen wurde (Vergleich) und dass die Datenbank geschlossen wurde.
