---
name: strata-branch-sandbox
description: Branches der Strata-Datenbank (nicht Git): forken, diff, preview, mergen. Laden bei Sandbox, Merge, db.branches, risikofrei testen.
---

Ziel: Riskante Änderungen an einer Strata-Datenbank zuerst in einem Branch ausprobieren und erst nach Prüfung übernehmen.

Gemeint sind Branches der Strata-Datenbank, nicht Git (dafür: Skill git-arbeiten). Ein Branch ist eine Copy-on-write-Kopie. Der Hauptzweig (`default`) bleibt unberührt, bis du bewusst mergst.

1. Der Standardablauf (immer alle 5 Schritte)
```python
# 1. Fork vom Hauptzweig
db.branches.fork("default", "experiment")

# 2. Auf dem Fork arbeiten. db.at(...) ist eine Sicht, Schreibzugriffe gehen in den Branch.
exp = db.at(branch="experiment")
exp.kv.put("config", "neu")
exp.json.set("user:1", "$.rolle", "admin")

# 3. Unterschiede ansehen (A -> B)
d = db.branches.diff("default", "experiment")
for s in d.spaces:
    print(s.capability, "hinzu:", s.added, "geändert:", s.modified, "entfernt:", s.removed)

# 4. Konflikte vorab prüfen. Schreibt nichts.
konflikte = db.branches.preview("experiment", "default").conflicts
if konflikte:
    ...  # nicht mergen, siehe unten

# 5. Erst nach Prüfung (und bei riskanten Änderungen nach Freigabe des Nutzers) mergen
ergebnis = db.branches.merge("experiment", "default")
print(ergebnis.applied, ergebnis.target_version)
```

2. Was gemerged wird und was nicht
- **Gemerged:** Key-Value, JSON, Vektoren.
- **Nur verglichen, nie übernommen:** Events und Graphen (`capabilities_unsupported`). Diese müssen direkt im Ziel geändert werden.
- Die Quelle bleibt nach dem Merge unverändert.

3. Konflikte
`merge` ist standardmäßig **strikt**. Haben beide Seiten dieselbe Sache verschieden geändert, wird `ConflictError` (`conflict.engine.promotion`) geworfen und **nichts** übernommen, auch nicht die unstrittigen Änderungen.

Vorgehen bei Konflikt:
a) Konflikt dem Nutzer zeigen (welche Schlüssel, welche Werte).
b) Auf dem Quell-Branch auflösen oder den Nutzer entscheiden lassen.
c) `preview` erneut, dann `merge`.
d) `strategy="source_wins"` nur bewusst und nur nach Zustimmung. Es überschreibt Ziel-Werte und löscht ggf. Einträge.

4. Weitere Befehle
```python
db.branches.list()                                   # alle Branches
db.branches.create("leer")                           # LEERER Branch, nicht mergebar mit default
db.branches.fork_at_version("default", "alt", receipt.commit.version)   # Fork aus der Vergangenheit
```

Branch verwerfen = einfach nicht mergen. `create` statt `fork` nur, wenn bewusst bei null begonnen wird. Er hat **keine gemeinsame Herkunft** (Fehler `invalid_argument.engine.branch_point` beim Merge).

5. Regeln für den Agenten
a) Jede Änderung mit Nebenwirkung (Massenänderung, Löschen, Schemaumbau) zuerst im Branch.
b) Namen: `agent/<aufgabe>-<datum>`, zum Beispiel `agent/bereinigung-2026-11-10`.
c) Vor dem Merge dem Nutzer die Zusammenfassung des `diff` zeigen.
d) Nach dem Merge Stichproben mit `db.kv.get` / `db.json.get` lesen.
e) Den Merge mit `db.events.append("branch.merge", {...})` protokollieren (siehe `strata-audit-log`).

Abschluss: Zeige die Zusammenfassung des diff, das Ergebnis von preview (Konflikte ja/nein) und ob gemergt wurde.
