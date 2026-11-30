---
name: strata-errors
description: Gérer les erreurs Strata : codes, .hint, try/except. À charger pour exception stratadb, ConflictError, NotFoundError.
---

Objectif : Reconnaître les erreurs Strata grâce à .code et .hint, les traiter correctement et écrire un code try/except robuste.

Toutes les erreurs métier sont des sous-classes de `stratadb.errors.StrataError`. **Toujours tester `.code`, jamais le texte du message.** Le `.hint` dit quoi faire.

```python
from stratadb import errors
try:
    db.at(branch="ghost").kv.get("k")
except errors.NotFoundError as e:
    print(e.code)   # not_found.engine.branch
    print(e.hint)   # instruction concrète sur la marche à suivre
except errors.StrataError as e:
    print(e.code, e.hint)
```

Lire sans résultat n’est **pas** une erreur, mais `None`.

1. Les codes les plus fréquents et que faire
- `invalid_argument.cli.no_database` : `open()` sans cible → Solution : indiquer un chemin, définir `STRATA_DB` ou utiliser `cache=True`
- `conflict.engine.promotion` : fusion stricte : les deux branches ont modifié la même chose différemment. **Rien n’a été appliqué** → Solution : lire d’abord `preview(...).conflicts`, résoudre le conflit sur la branche source, réessayer. N’utiliser `strategy="source_wins"` que délibérément
- `invalid_argument.engine.branch_point` : une branche créée avec `create()` n’a pas d’origine commune → Solution : utiliser `fork` au lieu de `create`
- `not_found.engine.branch` : la branche n’existe pas → Solution : vérifier `db.branches.list()`
- `inference.missing_api_key` : modèle cloud sans clé → Solution : définir `OPENAI_API_KEY` (ou la variable du fournisseur). Pas un bogue, juste de la configuration. Si la clé n’est arrivée dans la config qu’après `open()` : rouvrir
- `inference.provider_unavailable` : serveur injoignable → Solution : le serveur de modèle tourne-t-il ? Vérifier `OPENAI_BASE_URL`
- `failed_precondition.engine.writer_lock` : seconde ouverture exclusive (`ipc="off"`) → Solution : fermer le propriétaire ou utiliser `ipc="host"` (par défaut)
- `unavailable.executor.ipc_transport` : le handle propriétaire a été fermé → Solution : rouvrir la base (elle devient le nouveau propriétaire)
- `unavailable.engine.persistence` : la base a été mise à jour par une version plus récente → Solution : amener tous les lecteurs à la même version de stratadb
- `history_unavailable.engine.persistence_history` : `as_of_time` hors de l’historique (même « maintenant » compte !) → Solution : omettre les deux paramètres de temps pour l’état le plus récent
- `failed_precondition.sdk.handle_closed` : appel après `db.close()` → Solution : ne pas utiliser le handle après la fermeture
- `failed_precondition.engine.embedding_model_missing` : `text=` sur une collection de vecteurs sans modèle → Solution : définir `embedding_model` ou fournir des vecteurs prêts
- `failed_precondition.engine.*_not_empty` : suppression d’un graphe/d’une collection non vide → Solution : avec `force=True`, seulement après confirmation de l’utilisateur
- `unsupported.sdk.state_removed` : `db.state` utilisé → Solution : `db.kv` ou `db.json`

2. Réessayer ou non ?
- **Réessayable :** `unavailable.*` (transport), après réouverture.
- **Ne jamais réessayer à l’aveugle :** `conflict.*`. Résoudre d’abord la cause.
- En cas d’erreur, lire l’indication `retryable` dans `.hint`.

3. Voir tous les codes
```python
errors.catalog()      # les codes levés par le SDK lui-même
```
Les codes du moteur sont publiés par la CLI avec `strata agents errors`.

4. Règle pour votre propre code
a) Attraper d’abord la classe précise (`ConflictError`, `NotFoundError`), la classe générale `StrataError` en dernier.
b) Journaliser `.code` et `.hint` (voir `strata-audit-log`).
c) Jamais `except Exception: pass`. Un conflit de fusion avalé signifie que des données ne sont pas transférées sans que personne ne le remarque.

Pour finir : Pour chaque erreur, indiquez le code (.code), la cause et l’étape nécessaire tirée de .hint.
