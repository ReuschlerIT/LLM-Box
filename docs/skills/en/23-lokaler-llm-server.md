---
name: local-llm-server
description: Check and test a local model server (Ollama, LM Studio, llama.cpp, Strata). Load for server, model or tool-calling problems.
---

Goal: Check a local model server, talk to it and narrow down errors before you change anything in the code or prompt.

1. Usual default addresses (the user may have changed them: ask when they differ, do not guess)
- Ollama: http://localhost:11434 (models: /api/tags, OpenAI-compatible: /v1)
- LM Studio: http://localhost:1234/v1
- llama.cpp (llama-server) and Strata: http://localhost:8080/v1
- vLLM: http://localhost:8000/v1
An answer with an HTML page instead of JSON means: that is a web interface, not the API address.

2. Check in this order
a) Is something running on the port? Windows: netstat -ano | findstr :11434. Linux/WSL: ss -ltnp | grep 11434.
b) Does the server answer? curl.exe -s http://localhost:11434/api/tags (Ollama) or curl.exe -s http://localhost:1234/v1/models (OpenAI-compatible). In PowerShell "curl" is an alias: write curl.exe. "Connection refused" = server not started or wrong port.
c) Is the model there? Take the name EXACTLY from the model list (for Ollama Name:Tag, e.g. qwen2.5:7b).
d) Test request. Write the JSON with write_file into req.json (quotation marks get tangled in cmd and PowerShell, so always via a file):
   {"model":"NAME","messages":[{"role":"user","content":"Reply only with: OK"}],"max_tokens":20}
   curl.exe -s http://localhost:11434/v1/chat/completions -H "Content-Type: application/json" -d @req.json
   On the first call the server loads the model: that can take minutes. Set a high time limit.
e) Check tool calls (tool calling). Add to req.json "tools":[{"type":"function","function":{"name":"wetter","description":"Weather for a place","parameters":{"type":"object","properties":{"ort":{"type":"string"}},"required":["ort"]}}}] and ask "What is the weather in Cologne?". The answer must contain choices[0].message.tool_calls. If it is missing or the server says tools are not supported: the model or chat template cannot do it. Take another model, do not inflate the prompt.

3. Typical problems
- Very slow or aborting: the model is too big for the (V)RAM. Rule of thumb: size in GB ≈ parameters in billions × bits per weight / 8 (7B in Q4 ≈ 4 to 5 GB), plus room for the context (KV cache). GPU load: nvidia-smi. Remedy: smaller quantisation (e.g. Q4_K_M) or a smaller model.
- Answers are truncated or the beginning is "forgotten": the context window is too small. Ollama: context length (num_ctx or server setting), llama.cpp: -c, LM Studio: Context Length. More context costs VRAM.
- Access from other devices (e.g. an Android phone): the server must listen on 0.0.0.0 (Ollama: environment variable OLLAMA_HOST=0.0.0.0, llama-server: --host 0.0.0.0). The Windows firewall must allow the port: the user changes that, not you.
- Error in the browser with "CORS": the server does not allow the origin (Ollama: OLLAMA_ORIGINS).
- Server runs in WSL, call from Windows: localhost is usually passed through, otherwise the IP from wsl hostname -I.
- 401 or 403: key missing or wrong. The user enters it themselves.

4. Loading models
ollama pull NAME downloads several GB: ask the user first, check the free space and set a high time limit. GGUF files only from trustworthy sources.

5. Measure instead of guessing
Record before and after every settings change: response time, tokens per second (Ollama: ollama run NAME --verbose shows the "eval rate"), memory need. Change only one setting at a time.

6. Further reading
Connect Strata (db.ai) to this server: skill strata-local-qwen. Your own code against the interface: skill llm-api-integration.

Wrap-up: Give the address, the model tested, whether the answer and the tool call worked and the measured speed.
