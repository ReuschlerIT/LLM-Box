---
name: lokaler-llm-server
description: Lokalen Modellserver (Ollama, LM Studio, llama.cpp, Strata) prüfen und testen. Laden bei Server-, Modell- oder Tool-Calling-Problemen.
---

Ziel: Einen lokalen Modellserver prüfen, ansprechen und Fehler eingrenzen, bevor du am Code oder Prompt etwas änderst.

1. Übliche Standardadressen (der Nutzer kann sie geändert haben: bei Abweichung nachfragen, nicht raten)
- Ollama: http://localhost:11434 (Modelle: /api/tags, OpenAI-kompatibel: /v1)
- LM Studio: http://localhost:1234/v1
- llama.cpp (llama-server) und Strata: http://localhost:8080/v1
- vLLM: http://localhost:8000/v1
Eine Antwort mit einer HTML-Seite statt JSON heißt: Das ist eine Weboberfläche, nicht die API-Adresse.

2. Prüfen in dieser Reihenfolge
a) Läuft etwas auf dem Port? Windows: netstat -ano | findstr :11434. Linux/WSL: ss -ltnp | grep 11434.
b) Antwortet der Server? curl.exe -s http://localhost:11434/api/tags (Ollama) oder curl.exe -s http://localhost:1234/v1/models (OpenAI-kompatibel). In PowerShell ist "curl" ein Alias: schreibe curl.exe. "Connection refused" = Server nicht gestartet oder falscher Port.
c) Modell vorhanden? Übernimm den Namen EXAKT aus der Modellliste (bei Ollama Name:Tag, z. B. qwen2.5:7b).
d) Testanfrage. Schreibe das JSON mit write_file in req.json (Anführungszeichen in cmd und PowerShell verheddern sich, darum immer über eine Datei):
   {"model":"NAME","messages":[{"role":"user","content":"Antworte nur mit: OK"}],"max_tokens":20}
   curl.exe -s http://localhost:11434/v1/chat/completions -H "Content-Type: application/json" -d @req.json
   Beim ersten Aufruf lädt der Server das Modell: das kann Minuten dauern. Setze ein hohes Zeitlimit.
e) Werkzeugaufrufe (Tool Calling) prüfen. Ergänze req.json um "tools":[{"type":"function","function":{"name":"wetter","description":"Wetter für einen Ort","parameters":{"type":"object","properties":{"ort":{"type":"string"}},"required":["ort"]}}}] und frage "Wie ist das Wetter in Köln?". In der Antwort muss choices[0].message.tool_calls stehen. Fehlt es oder meldet der Server, Werkzeuge würden nicht unterstützt: Modell oder Chat-Vorlage kann es nicht. Nimm ein anderes Modell, blähe nicht den Prompt auf.

3. Typische Probleme
- Sehr langsam oder Abbruch: Das Modell ist zu groß für den (V)RAM. Faustregel: Größe in GB ≈ Parameter in Milliarden × Bits pro Gewicht / 8 (7B in Q4 ≈ 4 bis 5 GB), dazu Platz für den Kontext (KV-Cache). GPU-Auslastung: nvidia-smi. Abhilfe: kleinere Quantisierung (z. B. Q4_K_M) oder kleineres Modell.
- Antworten werden abgeschnitten oder der Anfang wird "vergessen": Das Kontextfenster ist zu klein. Ollama: Kontextlänge (num_ctx bzw. Server-Einstellung), llama.cpp: -c, LM Studio: Context Length. Mehr Kontext kostet VRAM.
- Zugriff von anderen Geräten (z. B. Android-Handy): Der Server muss auf 0.0.0.0 lauschen (Ollama: Umgebungsvariable OLLAMA_HOST=0.0.0.0, llama-server: --host 0.0.0.0). Die Windows-Firewall muss den Port erlauben: Das ändert der Nutzer, nicht du.
- Fehler im Browser mit "CORS": Der Server erlaubt die Herkunft nicht (Ollama: OLLAMA_ORIGINS).
- Server läuft in WSL, Aufruf von Windows: localhost wird meist durchgereicht, sonst die IP aus wsl hostname -I.
- 401 oder 403: Schlüssel fehlt oder ist falsch. Der Nutzer trägt ihn selbst ein.

4. Modelle laden
ollama pull NAME lädt mehrere GB: Frage vorher den Nutzer, prüfe den freien Platz und setze ein hohes Zeitlimit. GGUF-Dateien nur aus vertrauenswürdigen Quellen.

5. Messen statt vermuten
Halte vor und nach jeder Einstellungsänderung fest: Antwortzeit, Tokens pro Sekunde (Ollama: ollama run NAME --verbose zeigt die "eval rate"), Speicherbedarf. Ändere immer nur eine Einstellung gleichzeitig.

6. Weiterführend
Strata (db.ai) mit diesem Server verbinden: Skill strata-local-qwen. Eigener Code gegen die Schnittstelle: Skill llm-api-anbinden.

Abschluss: Nenne Adresse, getestetes Modell, ob Antwort und Werkzeugaufruf funktionierten und die gemessene Geschwindigkeit.
