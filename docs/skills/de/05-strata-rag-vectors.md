---
name: strata-rag-vectors
description: Vektorsuche und RAG mit Strata: Collections, Embeddings, Chunking. Laden bei semantische Suche, Embeddings, RAG, Wissensbasis, db.vectors.
---

Ziel: Texte als Vektoren in Strata speichern und per Ähnlichkeit durchsuchen (RAG), mit Quellenangabe.

1. Collection anlegen
```python
from stratadb import filters
db.vectors.create_collection("docs", dimension=384, metric="cosine")
```
Die **Dimension muss zum Embedding-Modell passen** und lässt sich später nicht ändern.

2. Variante A: Vektoren selbst liefern (am zuverlässigsten, kein Schlüssel nötig)
```python
db.vectors.upsert("docs", "d1", vektor_liste, metadata={"quelle": "handbuch.pdf", "seite": 3})
treffer = db.vectors.query("docs", frage_vektor, k=5, filter=filters.eq("quelle", "handbuch.pdf"))
for h in treffer:
    print(h.key, h.score, h.metadata)
```
Der Filter ist ein UND von Gleichheiten. Der Vektor wird **als Liste von Zahlen** übergeben.

3. Variante B: Strata bettet Text selbst ein
```python
db.vectors.create_collection("docs", dimension=384, embedding_model="miniLM")
db.vectors.upsert("docs", "d1", text="eine kleine Hauskatze")
db.vectors.query("docs", text="Kätzchen", k=5)
```
- Entweder `vector` **oder** `text=`, nie beides.
- Ohne deklariertes Modell wirft `text=` den Fehler `embedding_model_missing`.
- Dieses Einbetten braucht lokale Ausführung oder einen Anbieter. Prüfe zuerst `db.ai.status()`: Dort steht `local_execution` und welche Anbieter `ready` sind. Ist nichts bereit, Variante A nutzen.

4. Embeddings über Anbieter oder eigenen Server
```python
e = db.ai.embed(["Hallo", "Welt"], model="openai:text-embedding-3-small")
e.vectors            # Liste von Vektoren
```
`db.ai.embed` ist ein Netzwerkaufruf und braucht einen Schlüssel (`OPENAI_API_KEY`). Zeigt `OPENAI_BASE_URL` auf einen eigenen OpenAI-kompatiblen Server (vLLM, SGLang, Ollama), wird dieser genutzt, sofern er ein Embedding-Modell bereitstellt. Siehe `strata-local-qwen`. Das Chat-Modell Qwen selbst ist **kein** Embedding-Modell. Dafür ein eigenes Embedding-Modell verwenden.

5. RAG-Ablauf (Schritt für Schritt)
a) **Aufteilen:** Text in Abschnitte von etwa 500-1000 Zeichen mit 100 Zeichen Überlappung. An Absätzen trennen, nicht mitten im Satz.
b) **Speichern:** pro Abschnitt `upsert` mit Metadaten `quelle`, `abschnitt`, optional `seite`. Schlüssel `quelle#abschnittsnummer`.
c) **Suchen:** Frage einbetten, `query(k=4..6)`.
d) **Prompt bauen:** Treffer als nummerierte Quellen einfügen, dazu die Anweisung "Antworte nur anhand der Quellen. Steht die Antwort nicht darin, sage das."
e) **Zitieren:** Antwort mit Quelle und Abschnitt belegen.

```python
def chunks(text, size=800, overlap=100):
    out, i = [], 0
    while i < len(text):
        out.append(text[i:i+size]); i += size - overlap
    return out
```

6. Verwaltung
```python
db.vectors.list_collections().items      # vorhandene Collections mit count, dimension
db.vectors.update_embedding("docs", "d1", text="neuer Text")   # nur mit Modell
db.vectors.delete_collection("docs", force=True)               # nur nach Rückfrage!
```

7. Fallen
- Falsche Dimension = Fehler beim `upsert`. Zuerst `len(vektor)` prüfen.
- `score` bei `cosine`: höher ist ähnlicher.
- Metadaten nur einfache Werte (Text, Zahl, Wahrheitswert). Keine verschachtelten Objekte.
- Dokumente aus Branches mergen: Vektoren werden gemerged (siehe `strata-branch-sandbox`).

Abschluss: Antworte nur anhand der Treffer, nenne Quelle und Abschnitt und sage ehrlich, wenn nichts Passendes gefunden wurde.
