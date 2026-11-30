---
name: strata-local-qwen
description: Relier Qwen/un modèle local à Strata db.ai via un serveur compatible OpenAI. À charger pour Qwen, OPENAI_BASE_URL, vLLM, db.ai, GGUF.
---

Objectif : Rendre un modèle Qwen (ou un autre) utilisable dans Strata (db.ai) via un serveur compatible OpenAI.

1. Le modèle en bref
Qwen3.8-Flash-Next est un modèle ouvert, multimodal, à mélange d’experts d’Alibaba (publié le 26 août 2026) : 125 milliards de paramètres au total, 6 milliards actifs par jeton, un avant-goût de l’architecture Qwen4. Hugging Face : `Qwen/Qwen3.8-Flash-Next`. Les poids, une variante FP8 et une quantification GGUF d’Unsloth (`unsloth/Qwen3.8-Flash-Next-GGUF`) sont publiés. Le contexte est indiqué différemment selon le fournisseur (par exemple 32k chez un hébergeur). **Vérifiez-le sur votre serveur** et gardez des prompts courts.

Vérification rapide de ce que peut votre Strata :
```python
import stratadb
db = stratadb.open(cache=True)
print(db.ai.status())     # quels fournisseurs sont « ready », si l’exécution locale est possible
```

2. Voie 1 (recommandée) : serveur compatible OpenAI + Strata
Strata dispose d’un fournisseur OpenAI avec une **URL de base réglable**. Strata peut ainsi s’adresser à tout serveur proposant l’interface de chat OpenAI (`/v1/chat/completions`). Cela inclut vLLM, SGLang, llama.cpp (`llama-server`) et de nombreux hébergeurs.

a) Démarrer le serveur avec le modèle. Reprendre commandes et options **de la fiche du modèle** (vLLM et SGLang y sont décrits pour Qwen3.8-Flash-Next). Ports d’exemple : vLLM 8000, SGLang 30000, llama-server 8080.
b) Définir l’environnement :
```bash
export OPENAI_BASE_URL="http://localhost:8000/v1"
export OPENAI_API_KEY="lokal"          # les serveurs locaux ignorent en général la valeur, mais Strata en exige une
```
c) En Python :
```python
db = stratadb.open("./app-data")      # ouvrir APRÈS avoir défini les variables
r = db.ai.chat("Fasse in einem Satz zusammen: ...",
               model="openai:Qwen/Qwen3.8-Flash-Next", max_tokens=200)
print(r.content)
```
La partie après `openai:` doit être **exactement** le nom de modèle signalé par le serveur (`curl $OPENAI_BASE_URL/models`).

Les variables d’environnement sont lues à chaque appel. Les clés de la config Strata (`strata config set openai.api_key ...`) sont en revanche lues **à l’ouverture**. Après une modification, rouvrez la base.

3. Voie 2 : fournisseur hébergé
La même technique. `OPENAI_BASE_URL` sur l’URL du fournisseur, `OPENAI_API_KEY` sur sa clé. Qwen3.8-Flash-Next est proposé par plusieurs plateformes (par exemple via Vercel AI Gateway, Featherless, Opper). Prenez le nom du modèle et l’URL dans la documentation du fournisseur. N’écrivez **jamais** de clés dans le code ou les skills, seulement dans des variables d’environnement.

4. Voie 3 : modèles `local:` directement dans Strata (GGUF)
```python
qwen = db.ai.model("local:qwen3", n_ctx=8192)   # définir les paramètres de chargement une fois
qwen.chat("Fasse zusammen: ...")
```
Cela ne marche que si votre build Strata inclut l’exécution locale. `db.ai.status()["local_execution"]` doit valoir `True`. Si c’est `False`, `local_remedy` indique quoi faire (CLI : `strata inference install-local`) ou on utilise la voie 1. Un simple nom de modèle sans préfixe signifie toujours « local ».

5. Problèmes typiques
Vérifier le serveur lui-même (port, liste des modèles, requête de test, appel d’outils) : skill serveur-llm-local.
- `inference.missing_api_key` : variable manquante → Solution : définir `OPENAI_API_KEY` (une valeur factice suffit en local)
- `inference.provider_unavailable` : serveur injoignable → Solution : tourne-t-il ? Le port et `/v1` sont-ils corrects dans l’URL ?
- Réponse 404/« model not found » : le nom du modèle est faux → Solution : `curl $OPENAI_BASE_URL/models` et reprendre le nom exactement
- Réponse tronquée : `max_tokens` trop petit → Solution : l’augmenter
- Strata n’utilise pas la variable : la clé de config est lue à l’ouverture → Solution : rouvrir la base

6. Embeddings
Qwen3.8-Flash-Next est un **modèle de chat**, pas un modèle d’embedding. Pour la recherche vectorielle, mettez à disposition sur le serveur un modèle d’embedding distinct (voir `strata-rag-vectors`).

7. Test de fonctionnement rapide
```python
r = db.ai.chat("Antworte nur mit dem Wort: bereit", model="openai:Qwen/Qwen3.8-Flash-Next", max_tokens=10)
print(r.content)
```

Pour finir : Indiquez l’URL de base et le nom du modèle, le résultat du test de fonctionnement et, en cas d’erreur, le code avec la solution.
