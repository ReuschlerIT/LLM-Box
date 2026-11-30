---
name: travail-git
description: Utiliser Git : cloner, commiter, branches, pull/push, résoudre les conflits. À charger pour toute tâche avec git, GitHub, clone ou push.
---

Objectif : Utiliser Git de façon sûre et traçable, sans perdre de travail et sans publier de secrets.

1. Règles de base
- Vérifier avec check_tool (name : git) que Git est présent. Sinon : install_tool (winget, paquet Git.Git), puis vérifier à nouveau.
- run_command n’a pas de saisie clavier. Si Git demande un nom d’utilisateur, un mot de passe ou « yes/no », la commande se bloque. Avant les commandes réseau, définir GIT_TERMINAL_PROMPT=0 (cmd : set GIT_TERMINAL_PROMPT=0&& git fetch ; PowerShell : $env:GIT_TERMINAL_PROMPT='0'; git fetch) et une limite de temps (timeout 120). Si une fenêtre de connexion s’ouvre, c’est à l’utilisateur de la gérer : ne pas attendre indéfiniment.
- Ne jamais écrire de mots de passe, jetons ou clés dans des commandes ou des fichiers. L’accès passe par le Git Credential Manager (connexion dans le navigateur), une clé SSH ou un jeton que l’utilisateur enregistre lui-même.
- Avant toute modification : git status --short --branch. Avant chaque commit : lire git diff --staged.

2. Cloner
a) Si l’adresse ou le dossier cible manquent, demander avec ask_user (p. ex. https://github.com/NAME/REPO.git).
b) git clone URL nomdudossier. Cloner dans un sous-dossier, pas à la racine du workspace, si des fichiers s’y trouvent déjà. Seulement pour de très gros dépôts et si l’historique est sans importance : --depth 1.
c) Ensuite : git -C nomdudossier log --oneline -5, list_files, lire le README.
d) « Authentication failed » ou « could not read Username » : l’accès manque. Ne pas deviner. Demander à l’utilisateur d’exécuter une fois lui-même « git clone ... » dans un terminal (connexion dans le navigateur) ou de configurer une clé SSH/un jeton.

3. Enregistrer une modification (commit)
a) git switch -c feature/nom-court. Une branche propre par tâche, ne pas travailler directement sur main.
b) Indexer de façon ciblée : git add chemin/fichier. Pas aveuglément git add -A, sinon .env, node_modules, dossiers de build ou gros fichiers se retrouvent dans le commit. Vérifier .gitignore (node_modules/, dist/, .venv/, __pycache__/, .env).
c) Lire git diff --staged. S’il contient une clé, un jeton ou un mot de passe : ne pas commiter, charger le skill secrets-securite.
d) git commit -m "Courte description à l’impératif" (une ligne, 70 caractères environ au maximum : quoi et pourquoi). Une modification logique par commit.
e) « Author identity unknown » : demander nom et e-mail à l’utilisateur, puis les définir seulement pour ce dépôt : git config user.name "..." et git config user.email "..." (sans --global).

4. Envoyer (push)
- git push publie du travail. Seulement à la demande explicite de l’utilisateur. Montrer avant : git log origin/BRANCH..HEAD --oneline.
- Premier push d’une nouvelle branche : git push -u origin nomdebranche.
- Refusé (« rejected », « non-fast-forward ») : d’abord git pull --rebase, résoudre les conflits, puis pousser à nouveau. Jamais --force. Si c’est vraiment nécessaire, seulement --force-with-lease et avec accord explicite.
- En mode autonome, l’application bloque git push. Ne pas contourner (ni réécrire, ni passer par un script). Écrire « action manuelle requise » et donner à l’utilisateur la commande exacte.

5. Mettre à jour et conflits
a) git fetch, puis git status -sb : affiche « ahead/behind » dès que la branche a un upstream (après git push -u). Pour une nouvelle branche sans upstream : git log HEAD..origin/main --oneline liste ce qui est nouveau sur main.
b) git pull --rebase. En cas de modifications non commitées, d’abord git stash push -m "raison", ensuite git stash pop.
c) Conflit : git status affiche « both modified ». Ouvrir le fichier avec read_file et chercher <<<<<<<, ======= et >>>>>>>. Décider pour chaque endroit de ce qui reste (en cas de doute ask_user). Supprimer TOUS les marqueurs avec edit_file, puis git add fichier et git rebase --continue (pour un merge : git commit). Vérifier ensuite que le code fonctionne encore.
d) Perdu ? git rebase --abort ou git merge --abort rétablit l’ancien état.

6. Seulement avec accord explicite
Ces commandes : git reset --hard, git clean -fd, git checkout -- ., git push --force, git branch -D, réécrire l’historique. Elles détruisent du travail. Plus sûr : git stash, une branche de sauvegarde (git branch backup-DATE) ou git restore --staged fichier.

7. Utile
- Historique : git log --oneline --graph -15. Modifications d’un fichier : git log -p -3 -- fichier. Attribuer une ligne : git blame -L 10,20 fichier.
- Ne pas commiter de fichiers de plus de 50 Mo (GitHub refuse au-delà de 100 Mo) : Git LFS ou les garder hors du dépôt.
- Windows : l’avertissement « LF will be replaced by CRLF » est sans gravité. Les scripts qui tournent sous WSL/Linux exigent LF : dans .gitattributes « *.sh text eol=lf ».
- Les branches d’une base Strata (fork, merge dans stratadb) ne sont pas du Git : pour elles, skill strata-branch-sandbox.
- Le dépôt n’a pas de remote ? Vérifier git remote -v ; en ajouter un : git remote add origin URL.

Pour finir : Indiquez la branche, les derniers commits (git log --oneline -3) et si un push a eu lieu.
