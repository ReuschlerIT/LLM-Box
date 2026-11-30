---
name: strata-time-travel
description: Alten Strata-Datenstand lesen (as_of) und wiederherstellen. Laden bei alter Stand, Historie, Rollback, wiederherstellen, zu Zeitpunkt X.
---

Ziel: Frühere Stände einer Strata-Datenbank lesen und bei Bedarf wiederherstellen.

Jede Schreiboperation liefert eine **Quittung**. Aus ihr liest man frühere Stände. Es gibt **zwei Uhren**, die man nicht verwechseln darf.

1. Uhr 1: Logischer Commit-Zähler
`receipt.commit.version` und `receipt.commit.timestamp` sind **derselbe kleine Zähler** (kein Datum!).

```python
r1 = db.kv.put("k", "v1")
db.kv.put("k", "v2")
db.kv.get("k", as_of=r1.commit.version)    # b'v1'
```
Funktioniert mit jedem Lesebefehl (`kv.get`, `json.get`, ...).

2. Uhr 2: Echte Zeit
```python
r1.commit.committed_at                     # UTC-Mikrosekunden oder None
stratadb.to_datetime(r1.commit.committed_at)   # Datum mit Zeitzone; .astimezone() für lokal
db.kv.get("k", as_of_time=r1.commit.committed_at)   # Lesen "zu diesem Zeitpunkt"
```
`as_of_time` akzeptiert die Mikrosekunden-Zahl oder ein Datum mit Zeitzone.

3. Fallen
- **`as_of_time` klemmt nicht.** Ein Zeitpunkt außerhalb der Historie (auch `datetime.now()`, das liegt nach dem letzten Commit) wirft `HistoryUnavailableError`. Für den neuesten Stand beide Parameter **weglassen**.
- `committed_at` ist `None` bei Commits aus Versionen vor 1.2.1. Dann nur `as_of` benutzen.
- Das `as_of` erwartet den **logischen Wert**, nicht Mikrosekunden.
- Zeitpunkt merken: Für spätere Rückblicke die `receipt.commit.version` in einem Dokument speichern (`json.set("meta:release-1", {"version": ...})`).

4. Alten Stand wiederherstellen
Lesen allein verändert nichts. Zum Wiederherstellen:

```python
# Variante 1: Wert zurückschreiben
alt = db.kv.get("k", as_of=r1.commit.version)
db.kv.put("k", alt)

# Variante 2: ganzen Stand als Branch öffnen, prüfen und mergen
db.branches.fork_at_version("default", "wiederherstellung", r1.commit.version)
# danach diff und merge wie in strata-branch-sandbox
```
Variante 2 ist für viele Änderungen sicherer. Bedenke: Events und Graphen werden nicht gemerged.

5. Änderungen zwischen zwei Ständen anzeigen
```python
vorher = db.json.get("user:1", as_of=v_alt)
jetzt  = db.json.get("user:1")
print(vorher, "->", jetzt)
```
Für größere Vergleiche: Fork aus der Vergangenheit, dann `db.branches.diff("default", "wiederherstellung")`.

6. Ereignisse nach Zeit
Der Zeitstempel eines Ereignisses (`ev.timestamp`) ist seine **Eintrittszeit**, eine andere Achse als `committed_at`. Für Details `stratadb.agents_guide()` lesen.

Abschluss: Nenne, welcher Stand gelesen wurde (Version oder Zeitpunkt) und ob etwas wiederhergestellt oder nur gelesen wurde.
