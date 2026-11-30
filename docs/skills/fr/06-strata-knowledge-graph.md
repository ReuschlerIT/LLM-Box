---
name: strata-knowledge-graph
description: Graphe de connaissances avec Strata : nœuds, arêtes, voisins, plus courts chemins. À charger pour graphe, relations, dépendances, db.graphs.
---

Objectif : Enregistrer des relations sous forme de graphe de connaissances dans Strata et les interroger (voisins, plus courts chemins).

1. Création
```python
db.graphs.create("team")
db.graphs.add_node("team", "ada")
db.graphs.add_node("team", "grace")
db.graphs.add_edge("team", "ada", "arbeitet_mit", "grace")   # (graphe, de, type d’arête, vers)
```

2. Interrogation
```python
for n in db.graphs.neighbors("team", "ada"):
    print(n.node_id)                         # voisin (par défaut : arêtes sortantes seulement ; direction="both" pour les deux sens)
for n in db.graphs.neighbors("team", "grace", direction="incoming"):
    print(n.node_id)                         # qui pointe vers grace
db.graphs.list()                             # noms de tous les graphes
db.graphs.meta("team")                       # node_count, edge_count, import_pending
```

**Pièges importants :** `neighbors` ne renvoie par défaut que les arêtes sortantes (`direction="outgoing"`). Pour « relié, quel que soit le sens », indiquez `direction="both"`. Pour le voisin, utilisez toujours `n.node_id`. `n.dst` est la cible de l’arête. Avec `direction="incoming"`, c’est le nœud interrogé lui-même, donc **faux** comme voisin.

3. Plus courts chemins
```python
routen = db.graphs.analytics.sssp("team", "ada")                 # à partir du moteur Strata 1.2.5
routen.distances                     # {'ada': 0.0, 'grace': 1.0, ...}
routen.path_to("grace")              # ['ada', 'grace'] ou None
db.graphs.analytics.sssp("team", "ada", edge_types=["arbeitet_mit"])
```

4. Règles de modélisation
a) **ID de nœud = nom stable** en minuscules sans espaces (`projekt_atlas`, `person_ada`). Les textes d’affichage vont dans un document JSON `node:<id>`, pas dans l’ID.
b) **Type d’arête = verbe en minuscules** (`leitet`, `haengt_ab_von`). Peu de types fixes.
c) Créer les deux nœuds avant `add_edge`.
d) Extraire des faits d’un texte : la phrase « Ada dirige le projet Atlas » → nœuds `person_ada`, `projekt_atlas`, arête `leitet`. N’extraire que ce qui figure dans le texte.
e) Éviter les nœuds en double : vérifier d’abord `db.graphs.neighbors` ou un index JSON `node:<id>`.

5. Limites
- Lors des fusions de branches, les graphes sont **seulement comparés, pas repris** (`capabilities_unsupported`). Les modifications doivent donc être faites directement sur la branche cible.
- `db.graphs.delete(name, force=True)` supprime avec le contenu. Seulement après confirmation de l’utilisateur.
- Gros imports : `bulk_insert`. Vérifier ensuite `meta(name).import_pending` (doit être `False`).

Pour finir : Indiquez le nombre de nœuds et d’arêtes, répondez aux questions avec des ID de nœuds et dites si la recherche s’est faite dans un sens ou dans les deux.
