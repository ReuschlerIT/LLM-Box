---
name: strata-time-travel
description: Lire un ancien état Strata (as_of) et le restaurer. À charger pour ancien état, historique, rollback, restaurer, à un instant X.
---

Objectif : Lire des états antérieurs d’une base Strata et les restaurer si nécessaire.

Chaque opération d’écriture renvoie un **reçu**. On y lit les états antérieurs. Il existe **deux horloges** à ne pas confondre.

1. Horloge 1 : compteur logique de commits
`receipt.commit.version` et `receipt.commit.timestamp` sont **le même petit compteur** (pas une date !).
```python
r1 = db.kv.put("k", "v1")
db.kv.put("k", "v2")
db.kv.get("k", as_of=r1.commit.version)    # b'v1'
```
Fonctionne avec toute commande de lecture (`kv.get`, `json.get`, ...).

2. Horloge 2 : temps réel
```python
r1.commit.committed_at                     # microsecondes UTC ou None
stratadb.to_datetime(r1.commit.committed_at)   # date avec fuseau horaire ; .astimezone() pour l’heure locale
db.kv.get("k", as_of_time=r1.commit.committed_at)   # lecture « à ce moment-là »
```
`as_of_time` accepte le nombre de microsecondes ou une date avec fuseau horaire.

3. Pièges
- **`as_of_time` ne se cale pas.** Un instant hors de l’historique (même `datetime.now()`, qui est après le dernier commit) lève `HistoryUnavailableError`. Pour l’état le plus récent, **omettez** les deux paramètres.
- `committed_at` vaut `None` pour les commits de versions antérieures à 1.2.1. Utilisez alors seulement `as_of`.
- `as_of` attend la **valeur logique**, pas des microsecondes.
- Retenir l’instant : pour de futurs retours en arrière, enregistrer `receipt.commit.version` dans un document (`json.set("meta:release-1", {"version": ...})`).

4. Restaurer un ancien état
Lire seul ne modifie rien. Pour restaurer :
```python
# Variante 1 : réécrire la valeur
alt = db.kv.get("k", as_of=r1.commit.version)
db.kv.put("k", alt)

# Variante 2 : ouvrir tout l’état comme branche, vérifier et fusionner
db.branches.fork_at_version("default", "wiederherstellung", r1.commit.version)
# puis diff et fusion comme dans strata-branch-sandbox
```
La variante 2 est plus sûre pour de nombreuses modifications. Attention : les événements et les graphes ne sont pas fusionnés.

5. Afficher les modifications entre deux états
```python
vorher = db.json.get("user:1", as_of=v_alt)
jetzt  = db.json.get("user:1")
print(vorher, "->", jetzt)
```
Pour de plus grandes comparaisons : fork depuis le passé, puis `db.branches.diff("default", "wiederherstellung")`.

6. Événements selon le temps
L’horodatage d’un événement (`ev.timestamp`) est son **heure de survenue**, un axe différent de `committed_at`. Pour les détails, lisez `stratadb.agents_guide()`.

Pour finir : Dites quel état a été lu (version ou instant) et si quelque chose a été restauré ou seulement lu.
