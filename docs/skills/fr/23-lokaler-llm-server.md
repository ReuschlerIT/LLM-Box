---
name: serveur-llm-local
description: Vérifier et tester un serveur de modèles local (Ollama, LM Studio, llama.cpp, Strata). À charger pour problèmes de serveur ou de modèle.
---

Objectif : Vérifier un serveur de modèles local, lui parler et cerner les erreurs avant de modifier quoi que ce soit au code ou au prompt.

1. Adresses par défaut usuelles (l’utilisateur a pu les modifier : demander en cas d’écart, ne pas deviner)
- Ollama : http://localhost:11434 (modèles : /api/tags, compatible OpenAI : /v1)
- LM Studio : http://localhost:1234/v1
- llama.cpp (llama-server) et Strata : http://localhost:8080/v1
- vLLM : http://localhost:8000/v1
Une réponse avec une page HTML au lieu de JSON signifie : c’est une interface web, pas l’adresse de l’API.

2. Vérifier dans cet ordre
a) Quelque chose tourne-t-il sur le port ? Windows : netstat -ano | findstr :11434. Linux/WSL : ss -ltnp | grep 11434.
b) Le serveur répond-il ? curl.exe -s http://localhost:11434/api/tags (Ollama) ou curl.exe -s http://localhost:1234/v1/models (compatible OpenAI). Dans PowerShell, « curl » est un alias : écrire curl.exe. « Connection refused » = serveur non démarré ou mauvais port.
c) Le modèle est-il là ? Reprendre le nom EXACTEMENT de la liste des modèles (pour Ollama Nom:Tag, p. ex. qwen2.5:7b).
d) Requête de test. Écrire le JSON avec write_file dans req.json (les guillemets s’embrouillent dans cmd et PowerShell, donc toujours via un fichier) :
   {"model":"NAME","messages":[{"role":"user","content":"Réponds uniquement par : OK"}],"max_tokens":20}
   curl.exe -s http://localhost:11434/v1/chat/completions -H "Content-Type: application/json" -d @req.json
   Au premier appel, le serveur charge le modèle : cela peut prendre des minutes. Fixer une limite de temps élevée.
e) Vérifier les appels d’outils (tool calling). Compléter req.json avec "tools":[{"type":"function","function":{"name":"wetter","description":"Météo d’un lieu","parameters":{"type":"object","properties":{"ort":{"type":"string"}},"required":["ort"]}}}] et demander « Quel temps fait-il à Cologne ? ». La réponse doit contenir choices[0].message.tool_calls. S’il manque ou si le serveur indique que les outils ne sont pas pris en charge : le modèle ou le modèle de chat ne le sait pas. Prendre un autre modèle, ne pas gonfler le prompt.

3. Problèmes typiques
- Très lent ou arrêt : le modèle est trop gros pour la (V)RAM. Règle empirique : taille en Go ≈ paramètres en milliards × bits par poids / 8 (7B en Q4 ≈ 4 à 5 Go), plus de la place pour le contexte (cache KV). Charge GPU : nvidia-smi. Remède : quantification plus petite (p. ex. Q4_K_M) ou modèle plus petit.
- Réponses tronquées ou début « oublié » : la fenêtre de contexte est trop petite. Ollama : longueur de contexte (num_ctx ou réglage du serveur), llama.cpp : -c, LM Studio : Context Length. Plus de contexte coûte de la VRAM.
- Accès depuis d’autres appareils (p. ex. un téléphone Android) : le serveur doit écouter sur 0.0.0.0 (Ollama : variable d’environnement OLLAMA_HOST=0.0.0.0, llama-server : --host 0.0.0.0). Le pare-feu Windows doit autoriser le port : c’est l’utilisateur qui le modifie, pas vous.
- Erreur dans le navigateur avec « CORS » : le serveur n’autorise pas l’origine (Ollama : OLLAMA_ORIGINS).
- Le serveur tourne dans WSL, appel depuis Windows : localhost est en général relayé, sinon l’IP de wsl hostname -I.
- 401 ou 403 : clé manquante ou fausse. L’utilisateur la saisit lui-même.

4. Charger des modèles
ollama pull NOM télécharge plusieurs Go : demander d’abord à l’utilisateur, vérifier l’espace libre et fixer une limite de temps élevée. Fichiers GGUF seulement de sources dignes de confiance.

5. Mesurer au lieu de supposer
Noter avant et après chaque modification de réglage : temps de réponse, jetons par seconde (Ollama : ollama run NOM --verbose affiche le « eval rate »), besoin en mémoire. Ne modifier qu’un seul réglage à la fois.

6. Pour aller plus loin
Relier Strata (db.ai) à ce serveur : skill strata-local-qwen. Son propre code face à l’interface : skill integration-api-llm.

Pour finir : Indiquez l’adresse, le modèle testé, si la réponse et l’appel d’outil ont fonctionné et la vitesse mesurée.
