---
name: environnement-python
description: Installer et exécuter Python : venv, pip, scripts, erreurs. À charger pour toute tâche avec Python, pip, venv ou fichiers .py.
---

Objectif : Configurer et lancer Python de sorte que cela fonctionne de la même façon la prochaine fois.

1. Vérifier. check_tool pour python, py (Windows), pip, uv. Sous Windows, « python » peut n’être qu’un substitut du Microsoft Store. Testez donc vraiment : run_command « py --version » ou « python --version ». Si « Python was not found; run without arguments to install from the Microsoft Store » apparaît, Python n’est PAS installé.

2. Installer (seulement s’il manque, via install_tool avec autorisation). Windows : winget, paquet Python.Python.3.12. Linux/WSL : paquets apt python3, python3-venv, python3-pip. Choisissez la version selon les bibliothèques : pour les paquets d’IA (torch, transformers, etc.), 3.11 ou 3.12 est souvent plus sûr que la plus récente. « No matching distribution found » signifie en général : la version ou la plateforme ne convient pas. Consultez alors la documentation du paquet.

3. Un environnement virtuel par projet (isolé, rien ne casse sur le système).
   Windows : py -3.12 -m venv .venv
   Linux/WSL : python3 -m venv .venv
   PAS d’« activate » : chaque run_command est un nouveau shell, l’activation serait perdue. Appelez plutôt directement les programmes de l’environnement :
   Windows : .venv\Scripts\python.exe    Linux/WSL : .venv/bin/python

4. Installer des paquets. Toujours via « python -m pip », jamais un « pip » isolé (il pourrait appartenir à un autre Python) :
   .venv\Scripts\python.exe -m pip install -r requirements.txt
   ou individuellement : ... -m pip install nomdupaquet
   Puis vérifier : ... -c "import nomdupaquet; print(nomdupaquet.__version__)"
   Consigner les dépendances : ... -m pip freeze > requirements.txt (ou ne lister à la main que les paquets utilisés directement : plus court et plus lisible).
   Si uv est disponible, c’est bien plus rapide : uv venv, uv pip install -r requirements.txt, uv run script.py.

5. Exécuter : .venv\Scripts\python.exe -u script.py
   - -u désactive la mise en mémoire tampon pour que l’affichage en direct montre immédiatement du texte.
   - Windows : faire précéder de set PYTHONUTF8=1&& (cmd), sinon UnicodeEncodeError avec des accents ou des émojis.
   - Il n’y a pas de saisie clavier : input() se bloque. Transmettre les valeurs par argument (argparse), variable d’environnement ou fichier.
   - Skills avec leurs propres scripts (file-reader, office-*, pdf-tools, strata-*) : installer les paquets dans le même .venv et appeler les scripts avec son Python (`.venv\Scripts\python.exe scripts/NAME.py`).
   - Fixer une limite de temps (timeout). Pour les longues exécutions (entraînement, gros téléchargements), faire d’abord une mini-exécution (1 époque, 10 exemples). Rediriger la sortie vers un fichier (> log.txt 2>&1) et la consulter.

6. GPU et PyTorch. D’abord nvidia-smi : le système voit-il le GPU ? Récupérez la commande d’installation adaptée de torch sur pytorch.org (Get Started) via web_search/fetch_url, pas de mémoire : les variantes CUDA changent. Vérifier : ... -c "import torch; print(torch.__version__, torch.cuda.is_available())". False malgré un GPU signifie : version CPU installée ou pilote trop ancien. Annoncer à l’avance les téléchargements de plusieurs Go.

7. Erreurs typiques
   - ModuleNotFoundError : mauvais Python (pas celui du .venv) ou paquet manquant. Vérifier le chemin dans l’appel et : ... -c "import sys; print(sys.executable)".
   - « externally-managed-environment » (Linux/WSL) : ni --break-system-packages ni sudo pip. Utiliser le venv.
   - « Microsoft Visual C++ 14.0 or greater is required » : le paquet se compile depuis les sources. Essayer d’abord une autre version avec un wheel prêt (pip install --only-binary :all: nomdupaquet). Build Tools seulement après confirmation.
   - Erreurs SSL ou de connexion : réseau, proxy ou VPN. Informer l’utilisateur, ne pas désactiver la vérification des certificats.
   - PermissionError ou WinError 5 : fichier verrouillé par un autre programme. Ne pas forcer en administrateur.

8. Tests. Installer pytest dans l’environnement, fichiers tests/test_*.py, exécution : ... -m pytest -q. Toujours corriger d’abord le premier message d’erreur, puis relancer. Chaque nouvelle fonction reçoit au moins un test pour le cas normal et un pour un cas limite (entrée vide, valeur limite).

9. Structure du projet : dossier de paquet ou src/, tests/, requirements.txt (ou pyproject.toml), .gitignore avec .venv/, __pycache__/ et .env, plus un README avec les lignes « Installation » et « Démarrage ».

Pour finir : Indiquez la version de Python, le chemin de l’interpréteur, les principaux paquets installés et la commande de démarrage exacte.
