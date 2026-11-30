---
name: strata-v1-migration
description: Convert old stratadb code (0.x) to V1. Load for Strata.open, kv_put, state_set, db.transaction or AttributeError.
---

Goal: Convert old stratadb code (version 0.x) to the current V1 syntax and warn about the file-format update of existing databases.

Older tutorials and training data show flat methods. V1 groups everything into namespaces. If an example contains `Strata.open` or `db.kv_put`, it is outdated.

1. Translation table
- `Strata.open("/pfad")` → `stratadb.open("/pfad")`
- `db.kv_put / kv_get / kv_delete / kv_list` → `db.kv.put / .get / .delete / .keys()`
- `db.json_set / json_get / json_delete` → `db.json.set / .get / .delete`
- `db.event_append / event_get / event_list` → `db.events.append / .get / .range`
- `db.vector_create_collection / vector_upsert / vector_search` → `db.vectors.create_collection / .upsert / .query`
- `db.state_set / state_get / state_cas` → removed. Use `db.kv` or `db.json`
- `db.transaction() / begin() / commit()` → removed. Every write commits on its own. For several writes: `put_many`, `set_many`

2. Procedure
a) Search the code for the old names: `grep -nE "Strata\.open|kv_put|kv_get|json_set|json_get|event_append|vector_upsert|vector_search|state_(set|get|cas)|\.transaction\(" -r .`
b) Replace according to the table.
c) Check return values: `kv.get` returns bytes or `None`. Lists come back as a `Page`; turn them into a list with `.all()`.
d) When in doubt, read `stratadb.agents_guide()`.
e) Test run with `stratadb.open(cache=True)`. No risk of data loss.

3. Important warning about existing databases
The first `stratadb.open(pfad)` with version 1.2.6 or newer **upgrades the database file format**, one way only. Older versions can no longer read it afterwards (error `unavailable.engine.persistence`, which looks like an outage but is permanent). **Copy the directory before the first open** and update all readers together.

4. Example
Old:
```python
db = Strata.open("./data")
db.kv_put("k", "v")
print(db.kv_get("k"))
```
New:
```python
db = stratadb.open("./data")
db.kv.put("k", "v")
print(db.kv.get("k"))   # b'v'
db.close()
```

Wrap-up: Name the converted places, the result of the test run and ALWAYS the warning: for existing databases, copy the directory before the first open (stratadb 1.2.6 and later upgrades the file format one way only).
