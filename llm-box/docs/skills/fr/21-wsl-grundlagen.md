---
name: bases-wsl
description: Exécuter des commandes Linux via WSL : vérification, scripts, chemins, droits, mémoire. À charger pour WSL, Ubuntu, bash ou Linux.
---

Objectif : Exécuter de façon fiable des commandes Linux via WSL (Windows Subsystem for Linux) depuis run_command.

1. Vérifier
a) run_command (cmd) : set WSL_UTF8=1&& wsl -l -v
   Cela liste les distributions et la version. Sans WSL_UTF8=1, la sortie est en UTF-16 : les lettres apparaissent avec des espaces.
   Il faut une distribution (p. ex. Ubuntu) en VERSION 2. Si elle manque : « wsl --install -d Ubuntu » exige des droits d’administrateur et en général un redémarrage. L’utilisateur le fait lui-même, vous ne faites qu’expliquer. Ensuite, il doit ouvrir Ubuntu une fois et créer nom d’utilisateur et mot de passe.
b) Test de fonctionnement : wsl -e bash -c "uname -a; whoami; pwd". On choisit une distribution précise avec -d Ubuntu.

2. Exécuter des commandes (règles dues à run_command)
- Il n’y a pas de saisie clavier. sudo demande le mot de passe et se bloque. Utilisez plutôt root : wsl -u root -e bash -c "apt-get update". Tout en non interactif : DEBIAN_FRONTEND=noninteractive, apt-get install -y, curl -fsSL, unzip -q.
- Les guillemets imbriqués (cmd, wsl, bash) tournent facilement mal. Au-delà d’une simple commande : écrire un script avec write_file (p. ex. wsl-setup.sh). Première ligne après le shebang : set -euo pipefail. Avant chaque section un echo "== Étape : ...". Puis : wsl -e bash ./wsl-setup.sh
- Cela économise aussi des autorisations : wsl et bash ne peuvent pas être autorisés durablement comme programme, chaque appel exige l’autorisation de l’utilisateur. Regroupez donc les étapes dans un script.
- Fins de ligne : un fichier de script en CRLF se termine par « bad interpreter: /bin/bash^M ». Remède : wsl -e sed -i "s/\r$//" wsl-setup.sh
- Le dossier de travail est repris : le workspace apparaît dans WSL comme /mnt/c/Users/.... Convertir les chemins : wsl wslpath -a "C:\Chemin" (vers Linux), wsl wslpath -w /home/NAME/fichier (vers Windows).
- Les variables d’environnement de Windows ne viennent pas avec. Les définir dans le script (export ...). Les permanentes vont dans ~/.profile (bash -l les lit ; ~/.bashrc est en général ignoré dans les shells non interactifs).
- Longues tâches : fixer un timeout élevé dans run_command (p. ex. 900), rediriger la sortie vers un fichier (> build.log 2>&1) et lire la fin avec read_file.

3. Fichiers et vitesse
- Le système de fichiers Linux (/home/NAME/...) est rapide. /mnt/c/... est beaucoup plus lent et n’a pas de droits Linux (chmod +x n’y agit pas correctement). Pour beaucoup de petits fichiers (npm, Gradle, git), travaillez dans le répertoire personnel Linux et ne recopiez que les résultats dans le workspace : cp fichier /mnt/c/... ou rsync -a --exclude node_modules --exclude build source/ cible/
- read_file n’atteint que le workspace. Si quelque chose est dans le répertoire personnel Linux, copiez-le d’abord là.
- WSL peut appeler des programmes Windows (p. ex. adb.exe, explorer.exe). C’est ainsi que l’on relie les deux côtés.

4. Ressources
- « Killed », Gradle ou Node s’arrête : pas assez de mémoire. Vérifier : wsl -e bash -c "free -h; df -h ~". Remède : fichier %UserProfile%\.wslconfig avec
  [wsl2]
  memory=8GB
  swap=8GB
  Ensuite, l’utilisateur doit exécuter lui-même « wsl --shutdown ». Vous ne le faites pas (en mode autonome, c’est bloqué) : dites-lui quoi faire.
- apt ou curl échouent : d’abord wsl -e bash -c "ping -c1 1.1.1.1; cat /etc/resolv.conf". Avec un VPN, c’est souvent un problème de DNS. Ne remaniez pas les fichiers système, informez l’utilisateur.
- Serveur dans WSL, appel depuis Windows : localhost est en général relayé. Sinon, prendre l’IP de wsl hostname -I.

Pour finir : Indiquez la distribution et la version de WSL, où se trouvent les fichiers (chemin Linux et Windows) et quelles commandes vous avez exécutées.
