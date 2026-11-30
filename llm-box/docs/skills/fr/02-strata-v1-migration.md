---
name: strata-v1-migration
description: Convertir l’ancien code stratadb (0.x) en V1. À charger pour Strata.open, kv_put, state_set, db.transaction ou AttributeError.
---

Objectif : Convertir l’ancien code stratadb (version 0.x) vers la syntaxe V1 actuelle et avertir de la mise à jour du format de fichier des bases existantes.

Les anciens tutoriels et données d’entraînement montrent des méthodes à plat. La V1 regroupe tout dans des espaces de noms. Si un exemple contient `Strata.open` ou `db.kv_put`, il est obsolète.

1. Tableau de correspondance
- `Strata.open("/pfad")` → `stratadb.open("/pfad")`
- `db.kv_put / kv_get / kv_delete / kv_list` → `db.kv.put / .get / .delete / .keys()`
- `db.json_set / json_get / json_delete` → `db.json.set / .get / .delete`
- `db.event_append / event_get / event_list` → `db.events.append / .get / .range`
- `db.vector_create_collection / vector_upsert / vector_search` → `db.vectors.create_collection / .upsert / .query`
- `db.state_set / state_get / state_cas` → supprimé. Utilisez `db.kv` ou `db.json`
- `db.transaction() / begin() / commit()` → supprimé. Chaque écriture est validée séparément. Pour plusieurs écritures : `put_many`, `set_many`

2. Marche à suivre
a) Cherchez dans le code les anciens noms : `grep -nE "Strata\.open|kv_put|kv_get|json_set|json_get|event_append|vector_upsert|vector_search|state_(set|get|cas)|\.transaction\(" -r .`
b) Remplacez selon le tableau.
c) Vérifiez les valeurs de retour : `kv.get` renvoie des octets ou `None`. Les listes arrivent sous forme de `Page` ; transformez-les en liste avec `.all()`.
d) En cas de doute, lisez `stratadb.agents_guide()`.
e) Test avec `stratadb.open(cache=True)`. Aucun risque de perte de données.

3. Avertissement important sur les bases existantes
Le premier `stratadb.open(pfad)` avec la version 1.2.6 ou plus récente **met à jour le format de fichier de la base**, dans un seul sens. Les versions plus anciennes ne peuvent ensuite plus la lire (erreur `unavailable.engine.persistence`, qui ressemble à une panne mais est définitive). **Copiez le répertoire avant la première ouverture** et mettez à jour tous les lecteurs ensemble.

4. Exemple
Ancien :
```python
db = Strata.open("./data")
db.kv_put("k", "v")
print(db.kv_get("k"))
```
Nouveau :
```python
db = stratadb.open("./data")
db.kv.put("k", "v")
print(db.kv.get("k"))   # b'v'
db.close()
```

Pour finir : Indiquez les endroits convertis, le résultat du test et TOUJOURS l’avertissement : pour les bases existantes, copier le répertoire avant la première ouverture (stratadb 1.2.6 et plus met à jour le format de fichier dans un seul sens).
