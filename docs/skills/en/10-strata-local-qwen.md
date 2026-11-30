---
name: strata-local-qwen
description: Connect Qwen/local models to Strata db.ai via an OpenAI-compatible server. Load for Qwen, OPENAI_BASE_URL, vLLM, db.ai, GGUF.
---

Goal: Make a Qwen model (or another) usable in Strata (db.ai) via an OpenAI-compatible server.

1. The model in brief
Qwen3.8-Flash-Next is an open, multimodal mixture-of-experts model from Alibaba (released 26 August 2026): 125B parameters in total, 6B active per token, a foretaste of the Qwen4 architecture. Hugging Face: `Qwen/Qwen3.8-Flash-Next`. Weights, an FP8 variant and a GGUF quantisation from Unsloth (`unsloth/Qwen3.8-Flash-Next-GGUF`) are published. The context is stated differently depending on the provider (for example 32k at one host). **Check this on your server**, and keep prompts short.

Quick check of what your Strata can do:
```python
import stratadb
db = stratadb.open(cache=True)
print(db.ai.status())     # which providers are "ready", whether local execution is possible
```

2. Way 1 (recommended): OpenAI-compatible server + Strata
Strata has an OpenAI provider with a **configurable base URL**. With it Strata talks to any server that offers the OpenAI chat interface (`/v1/chat/completions`). That includes vLLM, SGLang, llama.cpp (`llama-server`) and many hosts.

a) Start the server with the model. Take commands and options **from the model card** (vLLM and SGLang are described there for Qwen3.8-Flash-Next). Example ports: vLLM 8000, SGLang 30000, llama-server 8080.
b) Set the environment:
```bash
export OPENAI_BASE_URL="http://localhost:8000/v1"
export OPENAI_API_KEY="lokal"          # local servers usually ignore the value, but Strata requires one
```
c) In Python:
```python
db = stratadb.open("./app-data")      # open AFTER setting the variables
r = db.ai.chat("Fasse in einem Satz zusammen: ...",
               model="openai:Qwen/Qwen3.8-Flash-Next", max_tokens=200)
print(r.content)
```
The part after `openai:` must be **exactly** the model name the server reports (`curl $OPENAI_BASE_URL/models`).

Environment variables are read on every call. Keys from the Strata config (`strata config set openai.api_key ...`), in contrast, are read **when opening**. After a change, reopen the database.

3. Way 2: hosted provider
The same technique. `OPENAI_BASE_URL` to the provider's URL, `OPENAI_API_KEY` to its key. Qwen3.8-Flash-Next is offered by several platforms (for example via Vercel AI Gateway, Featherless, Opper). Take model name and URL from the provider's documentation. **Never** write keys into code or skills, only into environment variables.

4. Way 3: `local:` models directly in Strata (GGUF)
```python
qwen = db.ai.model("local:qwen3", n_ctx=8192)   # set the load parameters once
qwen.chat("Fasse zusammen: ...")
```
This only works if your Strata build includes local execution. `db.ai.status()["local_execution"]` must be `True`. If it is `False`, `local_remedy` says what to do (CLI: `strata inference install-local`) or use way 1. A bare model name without a prefix always means "local".

5. Typical problems
Check the server itself (port, model list, test request, tool calling): skill local-llm-server.
- `inference.missing_api_key`: variable missing → Solution: set `OPENAI_API_KEY` (a dummy value is enough locally)
- `inference.provider_unavailable`: server not reachable → Solution: is it running? Are port and `/v1` in the URL correct?
- Answer 404/"model not found": model name is wrong → Solution: `curl $OPENAI_BASE_URL/models` and take the name exactly
- Truncated answer: `max_tokens` too small → Solution: increase it
- Strata does not use the variable: config key is read when opening → Solution: reopen the database

6. Embeddings
Qwen3.8-Flash-Next is a **chat model**, not an embedding model. For vector search provide a separate embedding model on the server (see `strata-rag-vectors`).

7. Quick function test
```python
r = db.ai.chat("Antworte nur mit dem Wort: bereit", model="openai:Qwen/Qwen3.8-Flash-Next", max_tokens=10)
print(r.content)
```

Wrap-up: Give the base URL and model name, the result of the function test and, for errors, the code with the solution.
