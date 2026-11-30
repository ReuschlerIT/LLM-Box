---
name: strata-rag-vectors
description: Recherche vectorielle et RAG avec Strata : collections, embeddings. À charger pour recherche sémantique, RAG, db.vectors.
---

Objectif : Enregistrer des textes sous forme de vecteurs dans Strata et les rechercher par similarité (RAG), avec indication de la source.

1. Créer une collection
```python
from stratadb import filters
db.vectors.create_collection("docs", dimension=384, metric="cosine")
```
La **dimension doit correspondre au modèle d’embedding** et ne peut plus être modifiée ensuite.

2. Variante A : fournir soi-même les vecteurs (la plus fiable, aucune clé nécessaire)
```python
db.vectors.upsert("docs", "d1", vektor_liste, metadata={"quelle": "handbuch.pdf", "seite": 3})
treffer = db.vectors.query("docs", frage_vektor, k=5, filter=filters.eq("quelle", "handbuch.pdf"))
for h in treffer:
    print(h.key, h.score, h.metadata)
```
Le filtre est un ET d’égalités. Le vecteur est transmis **sous forme de liste de nombres**.

3. Variante B : Strata calcule lui-même l’embedding du texte
```python
db.vectors.create_collection("docs", dimension=384, embedding_model="miniLM")
db.vectors.upsert("docs", "d1", text="eine kleine Hauskatze")
db.vectors.query("docs", text="Kätzchen", k=5)
```
- Soit `vector`, **soit** `text=`, jamais les deux.
- Sans modèle déclaré, `text=` lève l’erreur `embedding_model_missing`.
- Cet embedding exige une exécution locale ou un fournisseur. Vérifiez d’abord `db.ai.status()` : on y voit `local_execution` et quels fournisseurs sont `ready`. Si rien n’est prêt, utilisez la variante A.

4. Embeddings via un fournisseur ou son propre serveur
```python
e = db.ai.embed(["Hallo", "Welt"], model="openai:text-embedding-3-small")
e.vectors            # liste de vecteurs
```
`db.ai.embed` est un appel réseau et exige une clé (`OPENAI_API_KEY`). Si `OPENAI_BASE_URL` pointe vers un serveur compatible OpenAI personnel (vLLM, SGLang, Ollama), celui-ci est utilisé, à condition qu’il propose un modèle d’embedding. Voir `strata-local-qwen`. Le modèle de chat Qwen n’est **pas** un modèle d’embedding. Utilisez pour cela un modèle d’embedding distinct.

5. Déroulement du RAG (pas à pas)
a) **Découper :** le texte en sections d’environ 500 à 1000 caractères avec 100 caractères de chevauchement. Couper aux paragraphes, pas au milieu d’une phrase.
b) **Enregistrer :** un `upsert` par section avec les métadonnées `quelle`, `abschnitt`, éventuellement `seite`. Clé `quelle#abschnittsnummer`.
c) **Rechercher :** calculer l’embedding de la question, `query(k=4..6)`.
d) **Construire le prompt :** insérer les résultats comme sources numérotées, avec la consigne « Réponds uniquement d’après les sources. Si la réponse n’y figure pas, dis-le. »
e) **Citer :** étayer la réponse avec la source et la section.
```python
def chunks(text, size=800, overlap=100):
    out, i = [], 0
    while i < len(text):
        out.append(text[i:i+size]); i += size - overlap
    return out
```

6. Gestion
```python
db.vectors.list_collections().items      # collections existantes avec count, dimension
db.vectors.update_embedding("docs", "d1", text="neuer Text")   # uniquement avec un modèle
db.vectors.delete_collection("docs", force=True)               # seulement après confirmation de l’utilisateur !
```

7. Pièges
- Une mauvaise dimension provoque une erreur à l’`upsert`. Vérifiez d’abord `len(vektor)`.
- `score` avec `cosine` : plus élevé signifie plus similaire.
- Métadonnées : uniquement des valeurs simples (texte, nombre, booléen). Pas d’objets imbriqués.
- Fusionner des documents issus de branches : les vecteurs sont fusionnés (voir `strata-branch-sandbox`).

Pour finir : Répondez uniquement d’après les résultats, indiquez la source et la section et dites honnêtement si rien d’adapté n’a été trouvé.
