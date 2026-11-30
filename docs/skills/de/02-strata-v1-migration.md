---
name: strata-v1-migration
description: Alten stratadb-Code (0.x) auf V1 umstellen. Laden bei Strata.open, kv_put, state_set, db.transaction oder AttributeError.
---

Ziel: Alten stratadb-Code (Version 0.x) auf die aktuelle V1-Syntax umstellen und vor dem Datei-Update bestehender Datenbanken warnen.

Ältere Tutorials und Trainingsdaten zeigen flache Methoden. V1 gruppiert alles in Namensräume. Wenn ein Beispiel `Strata.open` oder `db.kv_put` enthält, ist es veraltet.

1. Übersetzungstabelle
- `Strata.open("/pfad")` → `stratadb.open("/pfad")`
- `db.kv_put / kv_get / kv_delete / kv_list` → `db.kv.put / .get / .delete / .keys()`
- `db.json_set / json_get / json_delete` → `db.json.set / .get / .delete`
- `db.event_append / event_get / event_list` → `db.events.append / .get / .range`
- `db.vector_create_collection / vector_upsert / vector_search` → `db.vectors.create_collection / .upsert / .query`
- `db.state_set / state_get / state_cas` → entfernt. Benutze `db.kv` oder `db.json`
- `db.transaction() / begin() / commit()` → entfernt. Jeder Schreibzugriff committet einzeln. Für mehrere Schreibvorgänge: `put_many`, `set_many`

2. Vorgehen
a) Suche im Code nach den Alt-Namen: `grep -nE "Strata\.open|kv_put|kv_get|json_set|json_get|event_append|vector_upsert|vector_search|state_(set|get|cas)|\.transaction\(" -r .`
b) Ersetze nach der Tabelle.
c) Rückgabewerte prüfen: `kv.get` liefert Bytes oder `None`. Listen kommen als `Page` zurück, mit `.all()` zu einer Liste machen.
d) Bei Zweifel `stratadb.agents_guide()` lesen.
e) Testlauf mit `stratadb.open(cache=True)`. Kein Datenverlust-Risiko.

3. Wichtige Warnung zu bestehenden Datenbanken
Das erste `stratadb.open(pfad)` mit Version 1.2.6 oder neuer **aktualisiert das Dateiformat der Datenbank**, einseitig. Ältere Versionen können sie danach nicht mehr lesen (Fehler `unavailable.engine.persistence`, der wie ein Ausfall aussieht, aber dauerhaft ist). **Vor dem ersten Öffnen das Verzeichnis kopieren** und alle Leser gemeinsam aktualisieren.

4. Beispiel
Alt:
```python
db = Strata.open("./data")
db.kv_put("k", "v")
print(db.kv_get("k"))
```
Neu:
```python
db = stratadb.open("./data")
db.kv.put("k", "v")
print(db.kv.get("k"))   # b'v'
db.close()
```

Abschluss: Nenne die umgestellten Stellen, das Ergebnis des Testlaufs und IMMER die Warnung: Bei bestehenden Datenbanken vor dem ersten Öffnen das Verzeichnis kopieren (stratadb ab 1.2.6 aktualisiert das Dateiformat einseitig).
