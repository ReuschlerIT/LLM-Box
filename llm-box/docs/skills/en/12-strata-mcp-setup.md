---
name: strata-mcp-setup
description: Set up Strata as an MCP server for agents. Load for MCP, MCP server, strata mcp serve, connecting Strata as a tool.
---

Goal: Provide a Strata database via MCP as a tool for agents or editors.

MCP lets an agent operate the database through tools **without its own Python code** (`strata_*` tools). Strata speaks the same commands, value forms and error codes over CLI, MCP and Python.

1. Requirement
The `strata` program (CLI, part of strata-core) must be installed. The Python package `stratadb` **does not contain it**. Check: `strata --version`. If it is missing, follow the installation route in the Strata documentation (`stratadb.org`).

2. Generating the configuration snippet
```python
import stratadb
print(stratadb.mcp_config("./app-data"))
# {'command': 'strata', 'args': ['./app-data', 'mcp', 'serve']}
```
That is the start command: `strata ./app-data mcp serve`. Enter it in the client's MCP configuration. The usual form (slightly different per client, check the client's documentation):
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
**Use an absolute path.** Relative paths depend on the client's start folder.

3. Bringing skills and instructions into the project
```bash
npx skills add stratalab/strata-agent-skills     # official skill set (usage, branching, time travel)
```
Or from Python in a project folder:
```python
stratadb.init(".")    # creates .claude/skills/strata-python/SKILL.md plus AGENTS.md and CLAUDE.md (idempotent)
```
`stratadb.agents_skill()` prints the skill text, `stratadb.command_index()` the complete command catalogue.

4. Working rules over MCP
a) **Read first, then write.** First look at keys/documents.
b) Risky changes in a branch (`strata-branch-sandbox`).
c) Do not run an MCP server and exclusively opened Python handles on the same path at the same time (`ipc="off"`). By default several processes share the database, the first is the owner.
d) Do not end the owner process while others are connected (otherwise `unavailable.executor.ipc_transport`).
e) Format note: the first open with stratadb 1.2.6 or later upgrades the database one way only. Bring CLI and Python package to the **same** version.

5. Registering in the LLM Box
Desktop version only: Settings → MCP servers → "Add server …" → "Local program (stdio)". Command `strata`, arguments one per line: absolute path of the database, `mcp`, `serve`. Alternatively import a configuration in Claude Desktop format (`{"mcpServers": {...}}`, see above). Only enabled tools are passed on (limit adjustable), and every call needs approval.

6. Checking
After the restart, look at the tool list in the client. `strata_*` tools should appear. Then a harmless test: write a key, read it, delete it again.

Wrap-up: Give the start command, where the configuration was entered and whether the strata_* tools are visible.
