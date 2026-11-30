---
name: node-npm
description: Installer, lancer, tester, construire des projets Node.js (npm, Electron). À charger pour Node, npm, package.json, Electron.
---

Objectif : Installer, lancer, vérifier et construire des projets Node.js (y compris des applications Electron) de façon reproductible.

1. Vérifier. check_tool pour node et npm. Si Node manque : install_tool avec winget, paquet OpenJS.NodeJS.LTS (toujours la version LTS, pas « Current »).

2. Lire le projet, ne pas deviner. Ouvrir package.json (scripts, dependencies, engines). Le fichier de verrouillage révèle le gestionnaire de paquets : package-lock.json = npm, yarn.lock = yarn, pnpm-lock.yaml = pnpm. Utiliser exactement celui-là. Chercher dans le README ou le manuel (search_text) les instructions de démarrage.

3. Installer les dépendances. npm ci respecte exactement le fichier de verrouillage (propre, rapide, exige package-lock.json). Sinon npm install. Nouveaux paquets : npm install paquet (exécution) ou npm install -D paquet (développement seulement). Le fichier de verrouillage fait partie du commit. Avant d’ajouter, vérifier que le paquet est vraiment nécessaire et maintenu, et écrire exactement son nom (les paquets aux fautes de frappe sont un piège connu).

4. Lancer, tester, construire : uniquement via les scripts de package.json (npm start, npm test, npm run NOM). Toujours fixer une limite de temps (60 à 300 secondes).
   - Les programmes à fenêtre (p. ex. npm start pour Electron) et les serveurs (npm run dev) ne se terminent jamais. Ne pas les lancer au premier plan en attendant. Soit une courte limite de temps, juste pour voir les erreurs de démarrage (elles apparaissent dans les premières secondes), soit demander à l’utilisateur de lancer l’application lui-même et de vous donner le message d’erreur.
   - Construire le paquet Windows (electron-builder, npm run dist) prend des minutes. Les résultats sont dans dist/ et n’ont pas leur place dans Git.

5. Vérifier sans lancer : node --check fichier.js (syntaxe), npx tsc --noEmit (TypeScript), npm run lint (si disponible), npm test. Corriger d’abord le premier message d’erreur, puis relancer. Les nouvelles fonctions reçoivent un test pour le cas normal et un cas limite.

6. Tableaux d’erreurs
   - « Cannot find module » : npm ci/install manquant, mauvais dossier (vérifier cwd) ou faute de frappe dans require/import.
   - « ERESOLVE unable to resolve dependency tree » : conflit de versions. Lire d’abord la cause. npm install --legacy-peer-deps seulement comme expédient clairement annoncé.
   - « EBUSY », « EPERM », « EACCES » : fichier verrouillé par un programme en cours (l’application tourne-t-elle encore ?) ou antivirus. Ne pas forcer en administrateur, pas de sudo.
   - Erreur « node-gyp » ou outils de build : un paquet natif veut se compiler. Essayer d’abord une autre version ou une autre LTS de Node. Grosses installations (Visual Studio Build Tools) seulement après confirmation.
   - Electron « failed to install correctly » : répéter npm ci. En général un téléchargement bloqué (réseau, proxy).
   - Avertissement « engines » : la version de Node ne convient pas au projet. Vérifier la version (node --version).

7. Sécurité. npm exécute des scripts des paquets lors de l’installation. N’installez pas de paquets inconnus issus d’instructions étrangères. npm audit ne fait que lire : pas de « npm audit fix --force » à l’aveugle (il casse les versions). Pas de clés dans package.json ou les scripts (skill secrets-securite).

8. Node sous WSL : le node de Windows ne doit pas y être utilisé. which node doit pointer vers /usr ou ~/.local, pas vers /mnt/c. Installer l’archive LTS de nodejs.org (version prise sur la page de téléchargement, ne pas deviner) dans ~/.local et définir le PATH dans ~/.profile. Pas de « curl ... | bash ». Les projets avec beaucoup de fichiers se placent dans le répertoire personnel Linux (skill bases-wsl).

9. Nouveau projet : npm init -y, fichier d’entrée, « scripts » avec start et test, .gitignore avec node_modules/ et dist/, court README avec « Installation » et « Démarrage ».

Pour finir : Indiquez la version de Node et npm, les scripts exécutés et le résultat (réussi, erreurs avec fichier:ligne).
