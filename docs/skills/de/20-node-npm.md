---
name: node-npm
description: Node.js-Projekte installieren, starten, testen, bauen (npm, Electron). Laden bei Node, npm, package.json, Electron, JavaScript-Projekt.
---

Ziel: Node.js-Projekte (auch Electron-Apps) reproduzierbar installieren, starten, prüfen und bauen.

1. Prüfen. check_tool für node und npm. Fehlt Node: install_tool mit winget, Paket OpenJS.NodeJS.LTS (immer die LTS-Version, nicht "Current").

2. Projekt lesen, nicht raten. Öffne package.json (scripts, dependencies, engines). Die Lockdatei verrät den Paketmanager: package-lock.json = npm, yarn.lock = yarn, pnpm-lock.yaml = pnpm. Benutze genau diesen. Suche in README oder Handbuch (search_text) nach der Startanleitung.

3. Abhängigkeiten installieren. npm ci hält sich exakt an die Lockdatei (sauber, schnell, braucht package-lock.json). Sonst npm install. Neue Pakete: npm install paket (Laufzeit) oder npm install -D paket (nur Entwicklung). Die Lockdatei gehört mit in den Commit. Prüfe vor dem Hinzufügen, ob das Paket wirklich nötig und gepflegt ist, und schreibe den Namen exakt (Tippfehler-Pakete sind eine bekannte Falle).

4. Starten, testen, bauen: nur über die Skripte aus package.json (npm start, npm test, npm run NAME). Setze immer ein Zeitlimit (60 bis 300 Sekunden).
   - Programme mit Fenster (z. B. npm start bei Electron) und Server (npm run dev) enden nie. Starte sie nicht im Vordergrund und warte darauf. Entweder kurzes Zeitlimit, nur um Startfehler zu sehen (die erscheinen in den ersten Sekunden), oder bitte den Nutzer, die App selbst zu starten und dir die Fehlermeldung zu nennen.
   - Windows-Paket bauen (electron-builder, npm run dist) dauert Minuten. Ergebnisse liegen in dist/ und gehören nicht ins Git.

5. Prüfen ohne Start: node --check datei.js (Syntax), npx tsc --noEmit (TypeScript), npm run lint (falls vorhanden), npm test. Behebe zuerst die erste Fehlermeldung, dann neu laufen lassen. Neue Funktionen bekommen einen Test für den Normalfall und einen Randfall.

6. Fehlerbilder
   - "Cannot find module": npm ci/install fehlt, falscher Ordner (cwd prüfen) oder Tippfehler im require/import.
   - "ERESOLVE unable to resolve dependency tree": Versionskonflikt. Erst die Ursache lesen. npm install --legacy-peer-deps nur als bewusst genannter Notbehelf.
   - "EBUSY", "EPERM", "EACCES": Datei von einem laufenden Programm gesperrt (läuft die App noch?) oder Virenscanner. Nicht als Administrator erzwingen, kein sudo.
   - "node-gyp" oder Build-Tools-Fehler: ein natives Paket will kompilieren. Erst eine andere Version oder eine andere Node-LTS probieren. Große Installationen (Visual Studio Build Tools) nur nach Rückfrage.
   - Electron "failed to install correctly": npm ci wiederholen. Meist ein blockierter Download (Netz, Proxy).
   - "engines"-Warnung: Node-Version passt nicht zum Projekt. Version prüfen (node --version).

7. Sicherheit. npm führt bei der Installation Skripte der Pakete aus. Installiere keine unbekannten Pakete aus fremden Anleitungen. npm audit liest nur: kein blindes "npm audit fix --force" (es bricht Versionen). Keine Schlüssel in package.json oder Skripte (Skill geheimnisse-sicherheit).

8. Node in WSL: Das Windows-node darf dort nicht benutzt werden. which node muss auf /usr oder ~/.local zeigen, nicht auf /mnt/c. Installiere das LTS-Archiv von nodejs.org (Version von der Download-Seite, nicht raten) nach ~/.local und setze den PATH in ~/.profile. Kein "curl ... | bash". Projekte mit vielen Dateien liegen im Linux-Home (Skill wsl-grundlagen).

9. Neues Projekt: npm init -y, Einstiegsdatei, "scripts" mit start und test, .gitignore mit node_modules/ und dist/, kurze README mit "Einrichten" und "Starten".

Abschluss: Nenne Node- und npm-Version, die ausgeführten Skripte und das Ergebnis (bestanden, Fehler mit Datei:Zeile).
