---
name: strata-local-qwen
description: Qwen/lokales Modell per OpenAI-kompatiblem Server an Strata db.ai anbinden. Laden bei Qwen, OPENAI_BASE_URL, vLLM, db.ai, GGUF.
---

Ziel: Ein Qwen-Modell (oder ein anderes) über einen OpenAI-kompatiblen Server in Strata (db.ai) nutzbar machen.

1. Das Modell in Kürze
Qwen3.8-Flash-Next ist ein offenes, multimodales Mixture-of-Experts-Modell von Alibaba (Veröffentlichung 26. August 2026): 125B Parameter gesamt, 6B aktiv pro Token, ein Vorgeschmack auf die Qwen4-Architektur. Hugging Face: `Qwen/Qwen3.8-Flash-Next`. Gewichte, FP8-Variante und eine GGUF-Quantisierung von Unsloth (`unsloth/Qwen3.8-Flash-Next-GGUF`) sind veröffentlicht. Der Kontext wird je nach Anbieter unterschiedlich angegeben (zum Beispiel 32k bei einem Hoster). **Prüfe das bei deinem Server**, und halte Prompts kurz.

Schnellprüfung, was dein Strata kann:

```python
import stratadb
db = stratadb.open(cache=True)
print(db.ai.status())     # welche Anbieter "ready" sind, ob lokale Ausführung möglich ist
```

2. Weg 1 (empfohlen): OpenAI-kompatibler Server + Strata
Strata hat einen OpenAI-Anbieter mit **einstellbarer Basis-URL**. Damit spricht Strata jeden Server an, der die OpenAI-Chat-Schnittstelle (`/v1/chat/completions`) anbietet. Dazu zählen vLLM, SGLang, llama.cpp (`llama-server`) und viele Hoster.

a) Server mit dem Modell starten. Befehle und Optionen **aus der Modellkarte** übernehmen (für Qwen3.8-Flash-Next sind vLLM und SGLang dort beschrieben). Beispiel-Ports: vLLM 8000, SGLang 30000, llama-server 8080.
b) Umgebung setzen:

```bash
export OPENAI_BASE_URL="http://localhost:8000/v1"
export OPENAI_API_KEY="lokal"          # lokale Server ignorieren den Wert meist, Strata verlangt aber einen
```
c) In Python:

```python
db = stratadb.open("./app-data")      # NACH dem Setzen der Variablen öffnen
r = db.ai.chat("Fasse in einem Satz zusammen: ...",
               model="openai:Qwen/Qwen3.8-Flash-Next", max_tokens=200)
print(r.content)
```
Der Teil nach `openai:` muss **genau** der Modellname sein, den der Server meldet (`curl $OPENAI_BASE_URL/models`).

Umgebungsvariablen werden bei jedem Aufruf gelesen. Schlüssel aus der Strata-Config (`strata config set openai.api_key ...`) werden dagegen **beim Öffnen** gelesen. Nach Änderung die Datenbank neu öffnen.

3. Weg 2: Gehosteter Anbieter
Dieselbe Technik. `OPENAI_BASE_URL` auf die URL des Anbieters, `OPENAI_API_KEY` auf dessen Schlüssel. Qwen3.8-Flash-Next wird von mehreren Plattformen angeboten (zum Beispiel über Vercel AI Gateway, Featherless, Opper). Modellname und URL der Doku des Anbieters entnehmen. Schlüssel **nie** in Code oder Skills schreiben, nur in Umgebungsvariablen.

4. Weg 3: `local:`-Modelle direkt in Strata (GGUF)
```python
qwen = db.ai.model("local:qwen3", n_ctx=8192)   # Lade-Parameter einmal festlegen
qwen.chat("Fasse zusammen: ...")
```
Das geht nur, wenn dein Strata-Build lokale Ausführung enthält. `db.ai.status()["local_execution"]` muss `True` sein. Ist es `False`, sagt `local_remedy` was zu tun ist (CLI: `strata inference install-local`) oder man nutzt Weg 1. Ein bloßer Modellname ohne Präfix bedeutet immer "lokal".

5. Fehlerbilder
Server selbst prüfen (Port, Modellliste, Testanfrage, Tool-Calling): Skill lokaler-llm-server.
- `inference.missing_api_key`: Variable fehlt → Lösung: `OPENAI_API_KEY` setzen (Dummywert reicht lokal)
- `inference.provider_unavailable`: Server nicht erreichbar → Lösung: Läuft er? Port und `/v1` in der URL richtig?
- Antwort 404/"model not found": Modellname stimmt nicht → Lösung: `curl $OPENAI_BASE_URL/models` und Namen exakt übernehmen
- Abgeschnittene Antwort: `max_tokens` zu klein → Lösung: Erhöhen
- Strata nutzt die Variable nicht: Config-Schlüssel wird beim Öffnen gelesen → Lösung: Datenbank neu öffnen

6. Embeddings
Qwen3.8-Flash-Next ist ein **Chat-Modell**, kein Embedding-Modell. Für Vektorsuche ein eigenes Embedding-Modell am Server bereitstellen (siehe `strata-rag-vectors`).

7. Kurzer Funktionstest
```python
r = db.ai.chat("Antworte nur mit dem Wort: bereit", model="openai:Qwen/Qwen3.8-Flash-Next", max_tokens=10)
print(r.content)
```

Abschluss: Nenne Basis-URL und Modellname, das Ergebnis des Funktionstests und bei Fehlern den Code mit der Lösung.
