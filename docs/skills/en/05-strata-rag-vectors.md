---
name: strata-rag-vectors
description: Vector search and RAG with Strata: collections, embeddings, chunking. Load for semantic search, embeddings, RAG, knowledge base, db.vectors.
---

Goal: Store texts as vectors in Strata and search them by similarity (RAG), with source references.

1. Creating a collection
```python
from stratadb import filters
db.vectors.create_collection("docs", dimension=384, metric="cosine")
```
The **dimension must match the embedding model** and cannot be changed later.

2. Option A: supply vectors yourself (most reliable, no key needed)
```python
db.vectors.upsert("docs", "d1", vektor_liste, metadata={"quelle": "handbuch.pdf", "seite": 3})
treffer = db.vectors.query("docs", frage_vektor, k=5, filter=filters.eq("quelle", "handbuch.pdf"))
for h in treffer:
    print(h.key, h.score, h.metadata)
```
The filter is an AND of equalities. The vector is passed **as a list of numbers**.

3. Option B: Strata embeds the text itself
```python
db.vectors.create_collection("docs", dimension=384, embedding_model="miniLM")
db.vectors.upsert("docs", "d1", text="eine kleine Hauskatze")
db.vectors.query("docs", text="Kätzchen", k=5)
```
- Either `vector` **or** `text=`, never both.
- Without a declared model, `text=` raises `embedding_model_missing`.
- This embedding needs local execution or a provider. First check `db.ai.status()`: it shows `local_execution` and which providers are `ready`. If nothing is ready, use option A.

4. Embeddings via a provider or your own server
```python
e = db.ai.embed(["Hallo", "Welt"], model="openai:text-embedding-3-small")
e.vectors            # list of vectors
```
`db.ai.embed` is a network call and needs a key (`OPENAI_API_KEY`). If `OPENAI_BASE_URL` points to your own OpenAI-compatible server (vLLM, SGLang, Ollama), that server is used, provided it offers an embedding model. See `strata-local-qwen`. The chat model Qwen itself is **not** an embedding model. Use a separate embedding model for that.

5. RAG procedure (step by step)
a) **Split:** text into sections of about 500-1000 characters with 100 characters of overlap. Split at paragraphs, not in the middle of a sentence.
b) **Store:** one `upsert` per section with metadata `quelle`, `abschnitt`, optionally `seite`. Key `quelle#abschnittsnummer`.
c) **Search:** embed the question, `query(k=4..6)`.
d) **Build the prompt:** insert the hits as numbered sources, plus the instruction "Answer only from the sources. If the answer is not in them, say so."
e) **Cite:** support the answer with source and section.
```python
def chunks(text, size=800, overlap=100):
    out, i = [], 0
    while i < len(text):
        out.append(text[i:i+size]); i += size - overlap
    return out
```

6. Management
```python
db.vectors.list_collections().items      # existing collections with count, dimension
db.vectors.update_embedding("docs", "d1", text="neuer Text")   # only with a model
db.vectors.delete_collection("docs", force=True)               # only after asking the user!
```

7. Pitfalls
- A wrong dimension causes an error on `upsert`. Check `len(vektor)` first.
- `score` with `cosine`: higher means more similar.
- Metadata only simple values (text, number, boolean). No nested objects.
- Merging documents from branches: vectors are merged (see `strata-branch-sandbox`).

Wrap-up: Answer only from the hits, name source and section, and say honestly if nothing suitable was found.
