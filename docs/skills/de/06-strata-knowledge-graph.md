---
name: strata-knowledge-graph
description: Wissensgraph mit Strata: Knoten, Kanten, Nachbarn, kürzeste Wege. Laden bei Graph, Beziehungen, Abhängigkeiten, wer kennt wen, db.graphs.
---

Ziel: Beziehungen als Wissensgraph in Strata speichern und abfragen (Nachbarn, kürzeste Wege).

1. Anlegen
```python
db.graphs.create("team")
db.graphs.add_node("team", "ada")
db.graphs.add_node("team", "grace")
db.graphs.add_edge("team", "ada", "arbeitet_mit", "grace")   # (graph, von, kantentyp, nach)
```

2. Abfragen
```python
for n in db.graphs.neighbors("team", "ada"):
    print(n.node_id)                         # Nachbar (Standard: nur ausgehende Kanten; direction="both" für beide Richtungen)
for n in db.graphs.neighbors("team", "grace", direction="incoming"):
    print(n.node_id)                         # wer zeigt auf grace
db.graphs.list()                             # Namen aller Graphen
db.graphs.meta("team")                       # node_count, edge_count, import_pending
```

**Wichtige Fallen:** `neighbors` liefert standardmäßig nur ausgehende Kanten (`direction="outgoing"`). Für „verbunden, egal in welche Richtung“ `direction="both"` angeben. Für den Nachbarn immer `n.node_id` benutzen. `n.dst` ist das Kantenziel. Bei `direction="incoming"` ist das der abgefragte Knoten selbst, also **falsch** als Nachbar.

3. Kürzeste Wege
```python
routen = db.graphs.analytics.sssp("team", "ada")                 # ab Strata-Engine 1.2.5
routen.distances                     # {'ada': 0.0, 'grace': 1.0, ...}
routen.path_to("grace")              # ['ada', 'grace'] oder None
db.graphs.analytics.sssp("team", "ada", edge_types=["arbeitet_mit"])
```

4. Modellierungsregeln
a) **Knoten-ID = stabiler Name** in Kleinbuchstaben ohne Leerzeichen (`projekt_atlas`, `person_ada`). Anzeigetexte gehören in ein JSON-Dokument `node:<id>`, nicht in die ID.
b) **Kantentyp = Verb in Kleinbuchstaben** (`leitet`, `haengt_ab_von`). Wenige, feste Typen.
c) Vor `add_edge` beide Knoten anlegen.
d) Aus Text Fakten extrahieren: Satz "Ada leitet Projekt Atlas" → Knoten `person_ada`, `projekt_atlas`, Kante `leitet`. Nur extrahieren, was im Text steht.
e) Doppelte Knoten vermeiden: vorher `db.graphs.neighbors` oder ein JSON-Index `node:<id>` prüfen.

5. Grenzen
- Graphen werden bei Branch-Merges **nur verglichen, nicht übernommen** (`capabilities_unsupported`). Änderungen müssen daher direkt auf dem Ziel-Branch passieren.
- `db.graphs.delete(name, force=True)` löscht samt Inhalt. Nur nach Rückfrage.
- Große Importe: `bulk_insert`. Danach `meta(name).import_pending` prüfen (muss `False` sein).

Abschluss: Nenne Knoten- und Kantenzahl, beantworte die Fragen mit Knoten-IDs und sage, ob in eine oder in beide Richtungen gesucht wurde.
