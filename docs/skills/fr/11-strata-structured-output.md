---
name: strata-structured-output
description: JSON fiable et appel d’outils avec Strata db.ai.chat : schéma, réparation, retry. À charger pour JSON schema, function calling, extraction.
---

Objectif : Obtenir d’un modèle un JSON fiable et des appels d’outils via Strata db.ai.chat : fournir un schéma, vérifier la réponse, relancer de façon ciblée.

Qwen3.8-Flash-Next n’a que 6 milliards de paramètres actifs par jeton. Il est rapide et économique, mais suit moins fidèlement les consignes de format complexes que les grands modèles. D’où : **fournir un schéma, vérifier la réponse, redemander précisément en cas d’erreur.**

1. Prérequis
- Module prêt et testé : `scripts/qwen_json.py`. LLM Box fournit les scripts ; les chemins de cette instruction sont déjà complets et s’utilisent tels quels. S’il manque, utilisez la section « Appel direct sans le module ».
- Appeler avec `python` (sous Windows, si cela ne marche pas : `py` ; environnement et paquets : skill environnement-python).
- `pip install stratadb`

2. Voie standard
```python
import sys; sys.path.insert(0, "scripts")
from qwen_json import chat_json

schema = {"type": "object",
          "properties": {"name": {"type": "string"},
                         "betrag": {"type": "number"},
                         "kategorie": {"type": "string", "enum": ["miete", "essen", "sonstiges"]}},
          "required": ["name", "betrag", "kategorie"]}

daten = chat_json(db, "Extrahiere: 'Pizza bei Luigi, 12,50 Euro'", schema,
                  model="openai:Qwen/Qwen3.8-Flash-Next")
```
Ce que fait `chat_json` :
a) Place le schéma dans le prompt système et (au premier essai) le transmet comme `json_schema=` au serveur.
b) Supprime `<think>...</think>`, les clôtures Markdown et le texte avant/après le JSON.
c) Vérifie types, champs obligatoires, `enum`.
d) En cas d’erreur : indique au modèle le problème précis et redemande (jusqu’à 2 fois).
e) Si le serveur ne gère pas `json_schema`, il réessaie sans.

3. Appel direct sans le module
```python
r = db.ai.chat("Hauptstadt von Frankreich und Einwohner?",
               model="openai:Qwen/Qwen3.8-Flash-Next",
               json_schema={"type": "object",
                            "properties": {"hauptstadt": {"type": "string"},
                                           "einwohner": {"type": "integer"}},
                            "required": ["hauptstadt", "einwohner"]})
import json; data = json.loads(r.content)
```
`r.content` est un **texte**. Toujours `json.loads` et entourer de `try/except`.

4. Appel d’outils
```python
tools = [{"type": "function", "function": {
    "name": "wetter",
    "description": "Wetter für eine Stadt abrufen",
    "parameters": {"type": "object",
                   "properties": {"stadt": {"type": "string"}},
                   "required": ["stadt"]}}}]

r = db.ai.chat("Wie ist das Wetter in Erfurt?", model="openai:Qwen/Qwen3.8-Flash-Next",
               tools=tools, tool_choice="required")
for call in r.tool_calls or []:
    name = call["function"]["name"]
    args = json.loads(call["function"]["arguments"])   # les arguments sont du TEXTE JSON
```
`tool_choice="required"` impose un appel ; sans cette indication, le modèle décide.

Le déroulement : modèle → `tool_calls` → **vous** exécutez la fonction → renvoyer le résultat comme message avec `role: "tool"` et `tool_call_id` → le modèle répond. Vérifiez la forme exacte du message de résultat dans `stratadb.agents_guide()` ou la documentation du serveur. Sans Strata (propre code HTTP) : skill integration-api-llm.

5. Vérifier ce que sait faire le serveur
```python
db.ai.capability("openai:Qwen/Qwen3.8-Flash-Next")
```
Cela montre ce que Strata suppose pour le préfixe du fournisseur (`supports_tools`, `supports_json_schema`). Que **votre serveur** (vLLM, SGLang, llama.cpp) en soit réellement capable dépend de sa configuration de démarrage. Pour l’appel d’outils, le serveur exige souvent une option propre. Voir la fiche du modèle Qwen3.8-Flash-Next. Un court essai est plus fiable qu’une supposition.

6. Conseils pour un petit nombre de paramètres actifs
a) **Peu de champs** par appel (moins de 8 environ). Répartir les grandes structures sur plusieurs appels.
b) **`enum` plutôt que texte libre** si possible.
c) Un court **exemple** dans le prompt (« Exemple de sortie : {...} »).
d) **Température basse** (0 à 0,3) pour l’extraction.
e) Pas besoin du mode réflexion pour l’extraction. Si le modèle produit des blocs `<think>`, `extract_json` les supprime.
f) **Toujours valider** le résultat avant qu’il n’entre dans la base. Ensuite seulement `db.json.set(...)`.

7. Autotest
`python scripts/qwen_json.py` affiche `OK` (fonctionne sans modèle, avec un substitut).

Pour finir : Indiquez le schéma, le nombre de relances et si la réponse a passé la vérification.
