---
name: strata-mcp-setup
description: Strata als MCP-Server für Agenten einrichten. Laden bei MCP, MCP-Server, strata mcp serve, Strata als Werkzeug einbinden.
---

Ziel: Eine Strata-Datenbank über MCP als Werkzeug für Agenten oder Editoren bereitstellen.

MCP lässt einen Agenten die Datenbank **ohne eigenen Python-Code** über Werkzeuge bedienen (`strata_*`-Tools). Strata spricht über CLI, MCP und Python dieselben Befehle, Wertformen und Fehlercodes.

1. Voraussetzung
Das `strata`-Programm (CLI, Teil von strata-core) muss installiert sein. Das Python-Paket `stratadb` **enthält es nicht**. Prüfen: `strata --version`. Fehlt es, Installationsweg der Strata-Dokumentation (`stratadb.org`) folgen.

2. Konfigurationsschnipsel erzeugen
```python
import stratadb
print(stratadb.mcp_config("./app-data"))
# {'command': 'strata', 'args': ['./app-data', 'mcp', 'serve']}
```

Das ist der Startbefehl: `strata ./app-data mcp serve`. In die MCP-Konfiguration des Clients eintragen. Die übliche Form (je nach Client leicht verschieden, Doku des Clients prüfen):

```json
{
  "mcpServers": {
    "strata": {
      "command": "strata",
      "args": ["/absoluter/pfad/zu/app-data", "mcp", "serve"]
    }
  }
}
```
**Absoluten Pfad** verwenden. Relative Pfade hängen vom Startordner des Clients ab.

3. Skills und Anweisungen ins Projekt bringen
```bash
npx skills add stratalab/strata-agent-skills     # offizielles Skill-Set (Nutzung, Branching, Zeitreise)
```
Oder aus Python in einem Projektordner:

```python
stratadb.init(".")    # legt .claude/skills/strata-python/SKILL.md sowie AGENTS.md und CLAUDE.md an (idempotent)
```
`stratadb.agents_skill()` gibt den Skill-Text aus, `stratadb.command_index()` den vollständigen Befehlskatalog.

4. Arbeitsregeln über MCP
a) **Erst lesen, dann schreiben.** Zuerst Schlüssel/Dokumente ansehen.
b) Riskante Änderungen im Branch (`strata-branch-sandbox`).
c) Nicht gleichzeitig MCP-Server und exklusiv geöffnete Python-Handles auf demselben Pfad (`ipc="off"`). Standardmäßig teilen sich mehrere Prozesse die Datenbank, der erste ist Besitzer.
d) Besitzerprozess nicht beenden, solange andere angebunden sind (sonst `unavailable.executor.ipc_transport`).
e) Format-Hinweis: Das erste Öffnen mit stratadb ab 1.2.6 aktualisiert die Datenbank einseitig. CLI und Python-Paket auf **gleiche** Version bringen.

5. In der LLM Box eintragen
Nur in der Desktop-Fassung: Einstellungen → MCP-Server → „Server hinzufügen …“ → „Lokales Programm (stdio)“. Befehl `strata`, Argumente eines pro Zeile: absoluter Pfad der Datenbank, `mcp`, `serve`. Alternativ eine Konfiguration im Claude-Desktop-Format (`{"mcpServers": {...}}`, siehe oben) übernehmen. Es gehen nur aktivierte Werkzeuge mit (Obergrenze einstellbar), jeder Aufruf braucht eine Freigabe.

6. Prüfen
Im Client nach dem Neustart die Werkzeugliste ansehen. Es sollten `strata_*`-Werkzeuge erscheinen. Dann ein harmloser Test: Schlüssel schreiben, lesen, wieder löschen.

Abschluss: Nenne den Startbefehl, wohin die Konfiguration eingetragen wurde und ob die strata_*-Werkzeuge sichtbar sind.
