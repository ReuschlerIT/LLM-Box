---
name: strata-audit-log
description: Manipulationssicheres Audit-Log mit Strata-Events und Hash-Kette. Laden bei Protokoll, Audit, Nachvollziehbarkeit, db.events, verify_chain.
---

Ziel: Entscheidungen, Tool-Aufrufe und Änderungen eines Agenten manipulationssicher protokollieren und die Kette prüfen.

Das Event-Log ist **append-only** und **hash-verkettet**: Einträge lassen sich nicht still ändern oder löschen, Manipulation wird erkannt.

1. Schreiben
```python
db.events.append("tool.call", {"tool": "suche", "args": {"q": "Strata"}, "ok": True})
db.events.append("entscheidung", {"was": "Branch gemerged", "grund": "Nutzer bestätigt"})
```
Rückgabe enthält `.sequence` (laufende Nummer). Format: `append(ereignisart, nutzdaten_dict)`.

2. Lesen
```python
db.events.len()                                  # Anzahl
ev = db.events.get(0)                            # erstes Ereignis
ev.event.event_type, ev.event.payload, ev.timestamp

for e in db.events.range(start=0):               # in Reihenfolge
    print(e.event.event_type, e.event.payload)

for e in db.events.range(0, reverse=True, limit=5):   # die neuesten 5, neueste zuerst
    ...
```

3. Integrität prüfen
```python
assert db.events.verify_chain().valid            # True = Kette unverändert
```
Regelmäßig prüfen, zum Beispiel beim Start und vor Berichten.

4. Namensschema für Ereignisarten
`bereich.aktion`, Kleinbuchstaben: `tool.call`, `tool.error`, `memory.remember`, `branch.merge`, `user.approval`, `file.write`.

5. Was ins Protokoll gehört
a) Jeder Tool-Aufruf mit Name, **gekürzten** Argumenten und Ergebnis (ok/Fehlercode).
b) Jede Änderung an Dateien oder Datenbank (was, wo, Branch).
c) Jede **Freigabe** des Nutzers im Wortlaut ("ja, mach das") mit Bezug auf die Aktion.
d) Jeden Fehler mit `e.code` (siehe `strata-errors`).

6. Was nicht hinein darf
Passwörter, Schlüssel, vollständige persönliche Daten. Das Log ist unveränderlich: **Was drin ist, bleibt drin.** Sensible Inhalte vorher kürzen oder durch eine ID ersetzen.

7. Hilfsfunktion
```python
import functools
def protokolliert(db, name):
    def deko(fn):
        @functools.wraps(fn)
        def inner(*a, **k):
            try:
                r = fn(*a, **k)
                db.events.append(f"tool.{name}", {"ok": True})
                return r
            except Exception as e:
                db.events.append(f"tool.{name}", {"ok": False, "fehler": getattr(e, "code", type(e).__name__)})
                raise
        return inner
    return deko
```

8. Grenzen
- Events werden bei Branch-Merges **nicht** übernommen. Protokoll immer im Ziel-Branch (`default`) schreiben, nicht im Experiment-Branch, sonst fehlt es nach dem Merge.
- Ein Ereignis lässt sich nicht korrigieren. Korrektur = neues Ereignis `korrektur` mit Verweis auf `sequence`.

Abschluss: Nenne die Zahl der Einträge und das Ergebnis von verify_chain(). Nichts Sensibles ins Protokoll schreiben.
