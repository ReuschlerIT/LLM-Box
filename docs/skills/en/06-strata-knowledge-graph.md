---
name: strata-knowledge-graph
description: Knowledge graph with Strata: nodes, edges, neighbors, shortest paths. Load for graph, relationships, dependencies, who knows whom.
---

Goal: Store relationships as a knowledge graph in Strata and query them (neighbors, shortest paths).

1. Creating
```python
db.graphs.create("team")
db.graphs.add_node("team", "ada")
db.graphs.add_node("team", "grace")
db.graphs.add_edge("team", "ada", "arbeitet_mit", "grace")   # (graph, from, edge type, to)
```

2. Querying
```python
for n in db.graphs.neighbors("team", "ada"):
    print(n.node_id)                         # neighbor (default: outgoing edges only; direction="both" for both directions)
for n in db.graphs.neighbors("team", "grace", direction="incoming"):
    print(n.node_id)                         # who points to grace
db.graphs.list()                             # names of all graphs
db.graphs.meta("team")                       # node_count, edge_count, import_pending
```

**Important pitfalls:** `neighbors` returns only outgoing edges by default (`direction="outgoing"`). For "connected, in whichever direction" pass `direction="both"`. For the neighbor always use `n.node_id`. `n.dst` is the edge target. With `direction="incoming"` that is the queried node itself, so it is **wrong** as a neighbor.

3. Shortest paths
```python
routen = db.graphs.analytics.sssp("team", "ada")                 # from Strata engine 1.2.5
routen.distances                     # {'ada': 0.0, 'grace': 1.0, ...}
routen.path_to("grace")              # ['ada', 'grace'] or None
db.graphs.analytics.sssp("team", "ada", edge_types=["arbeitet_mit"])
```

4. Modelling rules
a) **Node ID = stable name** in lowercase without spaces (`projekt_atlas`, `person_ada`). Display texts belong in a JSON document `node:<id>`, not in the ID.
b) **Edge type = verb in lowercase** (`leitet`, `haengt_ab_von`). Few, fixed types.
c) Create both nodes before `add_edge`.
d) Extract facts from text: the sentence "Ada leads project Atlas" → nodes `person_ada`, `projekt_atlas`, edge `leitet`. Extract only what is in the text.
e) Avoid duplicate nodes: check `db.graphs.neighbors` or a JSON index `node:<id>` first.

5. Limits
- On branch merges, graphs are **only compared, not applied** (`capabilities_unsupported`). Changes must therefore be made directly on the target branch.
- `db.graphs.delete(name, force=True)` deletes including content. Only after asking the user.
- Large imports: `bulk_insert`. Afterwards check `meta(name).import_pending` (must be `False`).

Wrap-up: Give node and edge counts, answer the questions with node IDs and say whether one or both directions were searched.
