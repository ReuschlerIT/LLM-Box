---
name: integration-api-llm
description: Écrire du code utilisant un modèle de langage via API : streaming, appels d’outils, JSON, erreurs, tests. À charger pour intégration LLM/IA.
---

Objectif : Du code qui utilise un modèle de langage via HTTP, robuste, sûr et testable sans modèle.

1. Clarifier d’abord (ask_user, si ouvert) : quelle interface ? Compatible OpenAI (POST BASE/v1/chat/completions, standard pour LM Studio, llama.cpp, vLLM, Strata, de nombreux services cloud), Ollama natif (/api/chat) ou Anthropic (/v1/messages avec les en-têtes x-api-key et anthropic-version) ? Local ou cloud ? Ne prenez pas de mémoire les noms de modèles et paramètres des fournisseurs cloud : lisez la documentation officielle (web_search, fetch_url), elle change.

2. Ne jamais figer la configuration dans le code. URL de base, nom du modèle, clé et limite de temps viennent de variables d’environnement ou de réglages. Clés : skill secrets-securite.

3. Requête (style OpenAI) : {"model", "messages":[{"role":"system|user|assistant|tool","content":...}], "temperature", "max_tokens", "stream"}. L’interface ne retient rien : envoyez à chaque requête l’historique pertinent. Respectez la limite de contexte : raccourcir ou résumer les anciens messages, conserver le prompt système.

4. Streaming. Avec "stream": true arrivent des Server-Sent Events : lignes « data: {...} », à la fin « data: [DONE] ». Mettre en tampon ligne par ligne, car un objet JSON peut arriver réparti sur plusieurs paquets. Ajouter choices[0].delta.content. Quand l’utilisateur appuie sur stop, interrompre la connexion (AbortController ou fermer la connexion). Les modèles à réflexion fournissent souvent des champs supplémentaires (p. ex. reasoning_content) ou des blocs <think> : les traiter séparément et vérifier dans la documentation du fournisseur s’ils doivent retourner dans l’historique.

5. Appel d’outils (tool calling). Envoyer « tools » avec un schéma JSON. Si message.tool_calls arrive, exécuter chaque appel et répondre avec {"role":"tool","tool_call_id":ID,"content":RÉSULTAT}. Puis redemander jusqu’à ce qu’il n’y ait plus de tool_calls.
   - Les arguments sont du TEXTE JSON : analyser avec try/catch. Un JSON cassé arrive : renvoyer l’erreur comme résultat de l’outil pour que le modèle se corrige.
   - Prévoir une limite de tours (p. ex. 10) et une limite de temps par outil.
   - Outils dangereux (modifier des fichiers, commandes, réseau, supprimer) seulement après autorisation de l’utilisateur et seulement dans le dossier autorisé.

6. Sortie structurée. Si vous avez besoin de JSON : schéma dans le prompt, si pris en charge response_format ou une grammaire (llama.cpp), puis TOUJOURS valider. En cas d’erreur 1 à 2 relances avec le message d’erreur dans le prompt. Ne jamais exécuter une sortie de modèle comme commande, l’insérer dans du SQL ou l’afficher comme HTML (nettoyer d’abord).

7. Gestion des erreurs. Fixer des limites de temps (connexion courte, lecture longue en streaming). 429 et 503 : jusqu’à 3 relances avec attente croissante. 400 : requête erronée, lire le message, ne pas répéter. 401 et 403 : clé. Réponse vide ou finish_reason « length » : tronquée (max_tokens ou contexte). Montrer à l’utilisateur des erreurs compréhensibles et ne jamais journaliser de clés.

8. Tester. D’abord à la main avec curl (skill serveur-llm-local), puis dans le code. Écrire des tests contre un substitut : un petit serveur qui renvoie des réponses fixes (aussi un flux cassé et un JSON d’outil cassé). Ainsi, les tests tournent sans modèle, gratuitement et de façon stable. Avec un vrai modèle : température 0 et vérifier des propriétés (JSON valide, outil appelé), pas la formulation exacte.

9. Coût et vitesse. Journaliser le nombre de jetons (champ usage). Garder des prompts système courts et placer ce qui est constant au début (mise en cache du prompt chez le fournisseur). Ne charger les longues instructions qu’en cas de besoin.

10. Avec Strata. Si le projet utilise Strata, l’appel d’outils et le JSON passent aussi par db.ai.chat : skill strata-structured-output.

Pour finir : Indiquez l’interface utilisée, quels cas sont testés (cas normal, flux, outil, erreur) et ce qui reste ouvert.
