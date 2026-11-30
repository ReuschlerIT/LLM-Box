---
name: llm-api-anbinden
description: Code schreiben, der ein Sprachmodell per API nutzt: Streaming, Tool-Calling, JSON, Fehler, Tests. Laden bei LLM-/KI-Anbindung im Code.
---

Ziel: Code, der ein Sprachmodell über HTTP nutzt, robust, sicher und ohne Modell testbar.

1. Zuerst klären (ask_user, falls offen): Welche Schnittstelle? OpenAI-kompatibel (POST BASIS/v1/chat/completions, Standard bei LM Studio, llama.cpp, vLLM, Strata, vielen Cloud-Diensten), Ollama nativ (/api/chat) oder Anthropic (/v1/messages mit Kopfzeilen x-api-key und anthropic-version)? Lokal oder Cloud? Modellnamen und Parameter von Cloud-Anbietern nicht aus dem Gedächtnis: Lies die offizielle Doku (web_search, fetch_url), sie ändert sich.

2. Konfiguration nie fest im Code. Basis-Adresse, Modellname, Schlüssel und Zeitlimit kommen aus Umgebungsvariablen oder Einstellungen. Schlüssel: Skill geheimnisse-sicherheit.

3. Anfrage (OpenAI-Stil): {"model", "messages":[{"role":"system|user|assistant|tool","content":...}], "temperature", "max_tokens", "stream"}. Die Schnittstelle merkt sich nichts: Sende bei jeder Anfrage die relevante Historie mit. Beachte die Kontextgrenze: Kürze oder fasse ältere Nachrichten zusammen, den Systemprompt behalte.

4. Streaming. Mit "stream": true kommen Server-Sent Events: Zeilen "data: {...}", am Ende "data: [DONE]". Puffere zeilenweise, denn ein JSON-Objekt kann über mehrere Pakete verteilt ankommen. Hänge choices[0].delta.content an. Beim Stopp durch den Nutzer die Verbindung abbrechen (AbortController bzw. Verbindung schließen). Denkende Modelle liefern oft Zusatzfelder (z. B. reasoning_content) oder <think>-Blöcke: Behandle sie getrennt und prüfe in der Doku des Anbieters, ob sie zurück in den Verlauf sollen.

5. Werkzeugaufrufe (Tool Calling). Sende "tools" mit JSON-Schema. Kommt message.tool_calls, führe jeden Aufruf aus und antworte mit {"role":"tool","tool_call_id":ID,"content":ERGEBNIS}. Frage dann erneut an, bis keine tool_calls mehr kommen.
   - Die Argumente sind ein JSON-TEXT: Parse mit try/catch. Kaputtes JSON kommt vor: Melde den Fehler als Werkzeugergebnis zurück, damit das Modell sich korrigiert.
   - Baue ein Rundenlimit (z. B. 10) und ein Zeitlimit je Werkzeug ein.
   - Gefährliche Werkzeuge (Dateien ändern, Befehle, Netz, Löschen) nur nach Freigabe des Nutzers und nur im erlaubten Ordner.

6. Strukturierte Ausgabe. Brauchst du JSON: Schema in den Prompt, falls unterstützt response_format oder eine Grammatik (llama.cpp), und danach IMMER validieren. Bei Fehlern 1 bis 2 Wiederholungen mit der Fehlermeldung im Prompt. Modellausgabe nie ungeprüft als Befehl ausführen, in SQL einsetzen oder als HTML anzeigen (erst bereinigen).

7. Fehlerbehandlung. Setze Zeitlimits (Verbindung kurz, Lesen bei Streaming lang). 429 und 503: bis zu 3 Wiederholungen mit wachsender Wartezeit. 400: Anfrage fehlerhaft, Meldung lesen, nicht wiederholen. 401 und 403: Schlüssel. Leere Antwort oder finish_reason "length": abgeschnitten (max_tokens oder Kontext). Zeige dem Nutzer verständliche Fehler und logge nie Schlüssel.

8. Testen. Erst von Hand mit curl (Skill lokaler-llm-server), dann im Code. Schreibe Tests gegen eine Attrappe: ein kleiner Server, der feste Antworten liefert (auch einen kaputten Stream und kaputtes Werkzeug-JSON). So laufen Tests ohne Modell, kostenlos und stabil. Mit echtem Modell: temperature 0 und auf Eigenschaften prüfen (JSON gültig, Werkzeug aufgerufen), nicht auf exakten Wortlaut.

9. Kosten und Tempo. Logge die Token-Zahlen (Feld usage). Halte Systemprompts kurz und lege Gleichbleibendes an den Anfang (Prompt-Caching beim Anbieter). Lange Anleitungen nur bei Bedarf laden.

10. Mit Strata. Nutzt das Projekt Strata, geht Tool-Calling und JSON auch über db.ai.chat: Skill strata-structured-output.

Abschluss: Nenne die verwendete Schnittstelle, welche Fälle getestet sind (Normalfall, Stream, Werkzeug, Fehler) und was noch offen ist.
