---
name: llm-api-integration
description: Write code that uses a language model via API: streaming, tool calling, JSON, errors, tests. Load for LLM/AI integration in code.
---

Goal: Code that uses a language model over HTTP, robust, safe and testable without a model.

1. Clarify first (ask_user, if open): which interface? OpenAI-compatible (POST BASE/v1/chat/completions, standard for LM Studio, llama.cpp, vLLM, Strata, many cloud services), Ollama native (/api/chat) or Anthropic (/v1/messages with the headers x-api-key and anthropic-version)? Local or cloud? Do not take model names and parameters of cloud providers from memory: read the official documentation (web_search, fetch_url), it changes.

2. Never hard-code configuration. Base address, model name, key and time limit come from environment variables or settings. Keys: skill secrets-security.

3. Request (OpenAI style): {"model", "messages":[{"role":"system|user|assistant|tool","content":...}], "temperature", "max_tokens", "stream"}. The interface remembers nothing: send the relevant history with every request. Mind the context limit: shorten or summarise older messages, keep the system prompt.

4. Streaming. With "stream": true Server-Sent Events arrive: lines "data: {...}", at the end "data: [DONE]". Buffer line by line, because one JSON object can arrive spread over several packets. Append choices[0].delta.content. When the user presses stop, abort the connection (AbortController or close the connection). Thinking models often deliver extra fields (e.g. reasoning_content) or <think> blocks: treat them separately and check in the provider's documentation whether they should go back into the history.

5. Tool calling. Send "tools" with a JSON schema. If message.tool_calls arrives, run every call and answer with {"role":"tool","tool_call_id":ID,"content":RESULT}. Then ask again until no more tool_calls come.
   - The arguments are JSON TEXT: parse with try/catch. Broken JSON happens: report the error back as the tool result so the model corrects itself.
   - Build in a round limit (e.g. 10) and a time limit per tool.
   - Dangerous tools (changing files, commands, network, deleting) only after the user's approval and only in the permitted folder.

6. Structured output. If you need JSON: schema in the prompt, if supported response_format or a grammar (llama.cpp), and afterwards ALWAYS validate. On errors 1 to 2 retries with the error message in the prompt. Never execute model output as a command, put it into SQL or display it as HTML (sanitise first).

7. Error handling. Set time limits (connection short, reading long when streaming). 429 and 503: up to 3 retries with growing wait. 400: request faulty, read the message, do not repeat. 401 and 403: key. Empty answer or finish_reason "length": truncated (max_tokens or context). Show the user understandable errors and never log keys.

8. Testing. First by hand with curl (skill local-llm-server), then in code. Write tests against a stand-in: a small server that delivers fixed answers (also a broken stream and broken tool JSON). That way tests run without a model, free of charge and stable. With a real model: temperature 0 and check properties (JSON valid, tool called), not the exact wording.

9. Cost and speed. Log the token counts (field usage). Keep system prompts short and put constant parts at the beginning (prompt caching at the provider). Load long instructions only when needed.

10. With Strata. If the project uses Strata, tool calling and JSON also work via db.ai.chat: skill strata-structured-output.

Wrap-up: Give the interface used, which cases are tested (normal case, stream, tool, error) and what is still open.
