---
name: strata-mcp-setup
description: Configurer Strata comme serveur MCP pour agents. À charger pour MCP, serveur MCP, strata mcp serve, Strata comme outil.
---

Objectif : Mettre une base Strata à disposition via MCP comme outil pour des agents ou des éditeurs.

MCP permet à un agent d’utiliser la base par des outils **sans code Python propre** (outils `strata_*`). Strata parle par CLI, MCP et Python les mêmes commandes, formes de valeurs et codes d’erreur.

1. Prérequis
Le programme `strata` (CLI, partie de strata-core) doit être installé. Le paquet Python `stratadb` **ne le contient pas**. Vérifier : `strata --version`. S’il manque, suivre la méthode d’installation de la documentation Strata (`stratadb.org`).

2. Générer l’extrait de configuration
```python
import stratadb
print(stratadb.mcp_config("./app-data"))
# {'command': 'strata', 'args': ['./app-data', 'mcp', 'serve']}
```
C’est la commande de démarrage : `strata ./app-data mcp serve`. À saisir dans la configuration MCP du client. La forme usuelle (légèrement différente selon le client, consulter la documentation du client) :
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
**Utilisez un chemin absolu.** Les chemins relatifs dépendent du dossier de démarrage du client.

3. Apporter skills et instructions dans le projet
```bash
npx skills add stratalab/strata-agent-skills     # jeu de skills officiel (usage, branches, voyage dans le temps)
```
Ou depuis Python dans un dossier de projet :
```python
stratadb.init(".")    # crée .claude/skills/strata-python/SKILL.md ainsi que AGENTS.md et CLAUDE.md (idempotent)
```
`stratadb.agents_skill()` affiche le texte du skill, `stratadb.command_index()` le catalogue complet des commandes.

4. Règles de travail via MCP
a) **Lire d’abord, écrire ensuite.** Regarder d’abord clés et documents.
b) Modifications risquées dans une branche (`strata-branch-sandbox`).
c) Ne pas faire tourner en même temps un serveur MCP et des handles Python ouverts en exclusif sur le même chemin (`ipc="off"`). Par défaut, plusieurs processus partagent la base, le premier est propriétaire.
d) Ne pas arrêter le processus propriétaire tant que d’autres y sont connectés (sinon `unavailable.executor.ipc_transport`).
e) Remarque de format : la première ouverture avec stratadb 1.2.6 ou plus met la base à jour dans un seul sens. Amener la CLI et le paquet Python à la **même** version.

5. Enregistrer dans LLM Box
Version bureau uniquement : Paramètres → Serveurs MCP → « Ajouter un serveur … » → « Programme local (stdio) ». Commande `strata`, arguments un par ligne : chemin absolu de la base, `mcp`, `serve`. Ou bien reprendre une configuration au format Claude Desktop (`{"mcpServers": {...}}`, voir ci-dessus). Seuls les outils activés sont transmis (limite réglable) et chaque appel demande une autorisation.

6. Vérification
Après le redémarrage, regardez la liste d’outils dans le client. Des outils `strata_*` doivent apparaître. Puis un test inoffensif : écrire une clé, la lire, la supprimer à nouveau.

Pour finir : Indiquez la commande de démarrage, où la configuration a été saisie et si les outils strata_* sont visibles.
