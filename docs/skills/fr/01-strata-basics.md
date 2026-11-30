---
name: strata-basics
description: Base Strata (stratadb) : ouvrir, fermer, utiliser KV et JSON. À charger pour Strata, stratadb, db.kv, db.json, stocker des données.
---

Objectif : Ouvrir une base Strata (stratadb) et écrire et lire des données via clé-valeur et JSON, sans deviner les noms de méthodes.

Strata est une base **embarquée** comme SQLite : pas de serveur, pas de port. Cinq briques dans une base : `kv`, `json`, `vectors`, `events`, `graphs`. Plus `db.ai` pour les modèles.

1. Premiers pas (toujours dans cet ordre)
a) Installé ? `pip install stratadb` (Python 3.9+, wheels prêts à l’emploi ; préparer l’environnement : skill environnement-python).
b) Un doute sur une méthode ? **Ne devinez pas.** Appelez `print(stratadb.agents_guide())`. C’est le guide officiel, exact pour la version.
c) Ouvrir, utiliser, fermer.

2. Ouverture
```python
import stratadb

db = stratadb.open("./app-data")        # persistante, créée si nécessaire
db = stratadb.open(cache=True)          # en mémoire uniquement, rien n’est conservé
db = stratadb.from_env()                # Pfad aus $STRATA_DB
with stratadb.open("./app-data") as db: # se ferme automatiquement
    ...
```

- `stratadb.open()` sans chemin et sans `cache=True` lève une erreur. Strata n’ouvre jamais silencieusement le répertoire courant.
- Toujours appeler `db.close()` ou utiliser `with`.
- Données importantes : `stratadb.open(pfad, durability="always")` sécurise chaque commit immédiatement. Par défaut (`"standard"`), les dernières écritures peuvent être perdues lors d’un plantage brutal.

3. Clé-valeur (`db.kv`)
```python
db.kv.put("greeting", "hello")
db.kv.get("greeting")            # b'hello'  (octets !)  -> .decode() pour du texte
db.kv.get("fehlt")               # None, ne lève PAS d’erreur
db.kv.exists("greeting")         # True
db.kv.put_many({"a": "1", "b": "2"})
db.kv.get_many(["a", "b", "x"])  # [b'1', b'2', None]
db.kv.keys(prefix="user:").all() # liste des clés
db.kv.count()
```

4. Documents JSON (`db.json`)
```python
db.json.set("user:1", {"name": "Ada", "roles": ["admin"]})  # document entier
db.json.set("user:1", "$.name", "Grace")                    # nur ein Feld per Pfad
db.json.get("user:1")            # {'name': 'Grace', 'roles': ['admin']}
db.json.get("user:1", "$.name")  # 'Grace'
db.json.get("fehlt")             # None
db.json.keys(prefix="user:").all()
```

Les données structurées vont dans `db.json`, pas sous forme de texte JSON dans `db.kv`.

5. Règles et pièges
- **Lire une clé absente renvoie `None`**, sans lever d’erreur. Toujours tester `None`.
- `kv.get` renvoie des **octets**, `json.get` renvoie des objets Python prêts à l’emploi.
- Chaque écriture renvoie un **reçu** (`receipt.commit.version`). Il sert au voyage dans le temps (skill `strata-time-travel`).
- Plusieurs processus peuvent ouvrir le même chemin (le premier est propriétaire, les autres se connectent). Ne fermez pas trop tôt le handle propriétaire.
- `db.state`, `db.kv_put`, `Strata.open` n’existent plus. Voir le skill `strata-v1-migration`.
- Schéma de noms de clés : `typ:id` (par exemple `user:1`, `note:2026-11-10`). C’est ce qui fait fonctionner `prefix=`.

6. Vérification
Après l’écriture, relire et comparer :

```python
db.json.set("t:1", {"ok": True})
assert db.json.get("t:1") == {"ok": True}
```

7. Autres skills
Vecteurs : `strata-rag-vectors` · graphe : `strata-knowledge-graph` · journal : `strata-audit-log` · branches : `strata-branch-sandbox` · mémoire : `strata-agent-memory` · erreurs : `strata-errors`.

Pour finir : Indiquez le chemin de la base, ce qui a été écrit et relu (comparaison) et que la base a été fermée.
