---
name: strata-basics
description: Strata database (stratadb): open, close, use KV and JSON. Load for Strata, stratadb, db.kv, db.json, storing data locally.
---

Goal: Open a Strata database (stratadb) and write and read data via key-value and JSON, without guessing method names.

Strata is an **embedded** database like SQLite: no server, no port. Five building blocks in one database: `kv`, `json`, `vectors`, `events`, `graphs`. Plus `db.ai` for models.

1. First steps (always in this order)
a) Installed? `pip install stratadb` (Python 3.9+, ready-made wheels; set up the environment: skill python-environment).
b) Unsure about a method? **Do not guess.** Call `print(stratadb.agents_guide())`. It is the official, version-exact guide.
c) Open, use, close.

2. Opening
```python
import stratadb

db = stratadb.open("./app-data")        # persistent, created if needed
db = stratadb.open(cache=True)          # in memory only, nothing is kept
db = stratadb.from_env()                # Pfad aus $STRATA_DB
with stratadb.open("./app-data") as db: # closes automatically
    ...
```

- `stratadb.open()` without a path and without `cache=True` raises an error. Strata never silently opens the current directory.
- Always call `db.close()` or use `with`.
- Important data: `stratadb.open(pfad, durability="always")` secures every commit immediately. The default (`"standard"`) may lose the last writes on a hard crash.

3. Key-value (`db.kv`)
```python
db.kv.put("greeting", "hello")
db.kv.get("greeting")            # b'hello'  (bytes!)  -> .decode() for text
db.kv.get("fehlt")               # None, does NOT raise
db.kv.exists("greeting")         # True
db.kv.put_many({"a": "1", "b": "2"})
db.kv.get_many(["a", "b", "x"])  # [b'1', b'2', None]
db.kv.keys(prefix="user:").all() # list of keys
db.kv.count()
```

4. JSON documents (`db.json`)
```python
db.json.set("user:1", {"name": "Ada", "roles": ["admin"]})  # whole document
db.json.set("user:1", "$.name", "Grace")                    # nur ein Feld per Pfad
db.json.get("user:1")            # {'name': 'Grace', 'roles': ['admin']}
db.json.get("user:1", "$.name")  # 'Grace'
db.json.get("fehlt")             # None
db.json.keys(prefix="user:").all()
```

Structured data belongs in `db.json`, not as JSON text in `db.kv`.

5. Rules and pitfalls
- **Reading a missing key returns `None`**, it does not raise. Always check for `None`.
- `kv.get` returns **bytes**, `json.get` returns ready Python objects.
- Every write returns a **receipt** (`receipt.commit.version`). It is needed for time travel (skill `strata-time-travel`).
- Several processes may open the same path (the first is the owner, the others connect). Do not close the owner handle early.
- `db.state`, `db.kv_put`, `Strata.open` no longer exist. See skill `strata-v1-migration`.
- Key naming scheme: `typ:id` (for example `user:1`, `note:2026-11-10`). That makes `prefix=` work.

6. Checking
After writing, read back and compare:

```python
db.json.set("t:1", {"ok": True})
assert db.json.get("t:1") == {"ok": True}
```

7. More skills
Vectors: `strata-rag-vectors` · graph: `strata-knowledge-graph` · log: `strata-audit-log` · branches: `strata-branch-sandbox` · memory: `strata-agent-memory` · errors: `strata-errors`.

Wrap-up: State the path of the database, what was written and read back (comparison), and that the database was closed.
