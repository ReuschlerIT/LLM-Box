---
name: strata-audit-log
description: Journal d’audit infalsifiable avec événements Strata et chaîne de hachage. À charger pour journal, audit, traçabilité, db.events.
---

Objectif : Journaliser de façon infalsifiable les décisions, appels d’outils et modifications d’un agent et vérifier la chaîne.

Le journal d’événements est **en ajout seul** et **chaîné par hachage** : les entrées ne peuvent pas être modifiées ou supprimées en silence, toute manipulation est détectée.

1. Écrire
```python
db.events.append("tool.call", {"tool": "suche", "args": {"q": "Strata"}, "ok": True})
db.events.append("entscheidung", {"was": "Branch gemerged", "grund": "Nutzer bestätigt"})
```
Le retour contient `.sequence` (numéro d’ordre). Format : `append(ereignisart, nutzdaten_dict)`.

2. Lire
```python
db.events.len()                                  # nombre
ev = db.events.get(0)                            # premier événement
ev.event.event_type, ev.event.payload, ev.timestamp

for e in db.events.range(start=0):               # dans l’ordre
    print(e.event.event_type, e.event.payload)

for e in db.events.range(0, reverse=True, limit=5):   # les 5 plus récents, le plus récent d’abord
    ...
```

3. Vérifier l’intégrité
```python
assert db.events.verify_chain().valid            # True = chaîne inchangée
```
Vérifier régulièrement, par exemple au démarrage et avant les rapports.

4. Schéma de noms des types d’événements
`bereich.aktion`, en minuscules : `tool.call`, `tool.error`, `memory.remember`, `branch.merge`, `user.approval`, `file.write`.

5. Ce qui doit figurer dans le journal
a) Chaque appel d’outil avec nom, arguments **abrégés** et résultat (ok/code d’erreur).
b) Chaque modification de fichiers ou de la base (quoi, où, branche).
c) Chaque **autorisation** de l’utilisateur mot pour mot (« oui, fais-le ») avec référence à l’action.
d) Chaque erreur avec `e.code` (voir `strata-errors`).

6. Ce qui ne doit pas y figurer
Mots de passe, clés, données personnelles complètes. Le journal est immuable : **ce qui y est, y reste.** Abrégez d’abord les contenus sensibles ou remplacez-les par un ID.

7. Fonction utilitaire
```python
import functools
def protokolliert(db, name):
    def deko(fn):
        @functools.wraps(fn)
        def inner(*a, **k):
            try:
                r = fn(*a, **k)
                db.events.append(f"tool.{name}", {"ok": True})
                return r
            except Exception as e:
                db.events.append(f"tool.{name}", {"ok": False, "fehler": getattr(e, "code", type(e).__name__)})
                raise
        return inner
    return deko
```

8. Limites
- Les événements ne sont **pas** repris lors des fusions de branches. Écrivez toujours le journal dans la branche cible (`default`), pas dans la branche d’expérience, sinon il manque après la fusion.
- Un événement ne peut pas être corrigé. Correction = nouvel événement `korrektur` renvoyant à `sequence`.

Pour finir : Indiquez le nombre d’entrées et le résultat de verify_chain(). N’écrivez rien de sensible dans le journal.
