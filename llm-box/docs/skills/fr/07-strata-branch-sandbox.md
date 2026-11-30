---
name: strata-branch-sandbox
description: Branches de la base Strata (pas Git) : fork, diff, preview, fusion. À charger pour sandbox, merge, db.branches, test sans risque.
---

Objectif : Essayer d’abord les modifications risquées d’une base Strata dans une branche et ne les appliquer qu’après vérification.

Il s’agit des branches de la base Strata, pas de Git (pour Git : skill travail-git). Une branche est une copie en copie sur écriture. La branche principale (`default`) reste intacte tant que vous ne fusionnez pas délibérément.

1. Le déroulement standard (toujours les 5 étapes)
```python
# 1. Fork depuis la branche principale
db.branches.fork("default", "experiment")

# 2. Travailler sur le fork. db.at(...) est une vue, les écritures vont dans la branche.
exp = db.at(branch="experiment")
exp.kv.put("config", "neu")
exp.json.set("user:1", "$.rolle", "admin")

# 3. Consulter les différences (A -> B)
d = db.branches.diff("default", "experiment")
for s in d.spaces:
    print(s.capability, "hinzu:", s.added, "geändert:", s.modified, "entfernt:", s.removed)

# 4. Vérifier les conflits à l’avance. N’écrit rien.
konflikte = db.branches.preview("experiment", "default").conflicts
if konflikte:
    ...  # ne pas fusionner, voir ci-dessous

# 5. Fusionner seulement après vérification (et, pour les changements risqués, après accord de l’utilisateur)
ergebnis = db.branches.merge("experiment", "default")
print(ergebnis.applied, ergebnis.target_version)
```

2. Ce qui est fusionné et ce qui ne l’est pas
- **Fusionné :** clé-valeur, JSON, vecteurs.
- **Seulement comparé, jamais repris :** événements et graphes (`capabilities_unsupported`). Ils doivent être modifiés directement dans la cible.
- La source reste inchangée après la fusion.

3. Conflits
`merge` est **strict** par défaut. Si les deux côtés ont modifié la même chose différemment, `ConflictError` (`conflict.engine.promotion`) est levée et **rien** n’est appliqué, pas même les modifications non contestées.

Marche à suivre en cas de conflit :
a) Montrer le conflit à l’utilisateur (quelles clés, quelles valeurs).
b) Le résoudre sur la branche source ou laisser l’utilisateur décider.
c) Relancer `preview`, puis `merge`.
d) N’utiliser `strategy="source_wins"` que délibérément et avec accord. Elle écrase les valeurs de la cible et peut supprimer des entrées.

4. Autres commandes
```python
db.branches.list()                                   # toutes les branches
db.branches.create("leer")                           # branche VIDE, non fusionnable avec default
db.branches.fork_at_version("default", "alt", receipt.commit.version)   # fork depuis le passé
```
Abandonner une branche = simplement ne pas la fusionner. N’utilisez `create` à la place de `fork` que pour repartir volontairement de zéro. Elle n’a **aucune origine commune** (erreur `invalid_argument.engine.branch_point` lors de la fusion).

5. Règles pour l’agent
a) Toute modification avec effets de bord (modification en masse, suppression, refonte du schéma) d’abord dans une branche.
b) Noms : `agent/<aufgabe>-<datum>`, par exemple `agent/bereinigung-2026-11-10`.
c) Avant la fusion, montrer à l’utilisateur le résumé du `diff`.
d) Après la fusion, contrôler par sondage avec `db.kv.get` / `db.json.get`.
e) Journaliser la fusion avec `db.events.append("branch.merge", {...})` (voir `strata-audit-log`).

Pour finir : Montrez le résumé du diff, le résultat de preview (conflits oui/non) et si la fusion a eu lieu.
