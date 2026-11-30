---
name: git-arbeiten
description: Git benutzen: Repo klonen, committen, Branch, pull/push, Konflikte lösen. Laden bei jedem Auftrag mit git, GitHub, clone oder push.
---

Ziel: Git sicher und nachvollziehbar benutzen, ohne Arbeit zu verlieren und ohne Geheimnisse zu veröffentlichen.

1. Grundregeln
- Prüfe mit check_tool (name: git), ob Git da ist. Fehlt es: install_tool (winget, Paket Git.Git), danach erneut prüfen.
- run_command hat keine Tastatureingabe. Fragt Git nach Benutzername, Passwort oder "yes/no", hängt der Befehl. Setze vor Netzwerkbefehlen GIT_TERMINAL_PROMPT=0 (cmd: set GIT_TERMINAL_PROMPT=0&& git fetch; PowerShell: $env:GIT_TERMINAL_PROMPT='0'; git fetch) und ein Zeitlimit (timeout 120). Öffnet sich ein Anmeldefenster, muss der Nutzer es bedienen: nicht endlos warten.
- Schreibe nie Passwörter, Tokens oder Schlüssel in Befehle oder Dateien. Der Zugang läuft über den Git Credential Manager (Anmeldung im Browser), einen SSH-Schlüssel oder ein Token, das der Nutzer selbst hinterlegt.
- Vor jeder Änderung: git status --short --branch. Vor jedem Commit: git diff --staged lesen.

2. Klonen
a) Fehlen Adresse oder Zielordner, frage mit ask_user (z. B. https://github.com/NAME/REPO.git).
b) git clone URL ordnername. Klone in einen Unterordner, nicht in den Workspace-Stamm, wenn dort schon Dateien liegen. Nur bei riesigen Repos und wenn die Historie egal ist: --depth 1.
c) Danach: git -C ordnername log --oneline -5, list_files, README lesen.
d) "Authentication failed" oder "could not read Username": Zugang fehlt. Nicht raten. Bitte den Nutzer, einmal selbst im Terminal "git clone ..." auszuführen (Browser-Anmeldung) oder einen SSH-Schlüssel/ein Token einzurichten.

3. Änderung festhalten (commit)
a) git switch -c feature/kurzer-name. Pro Aufgabe ein eigener Branch, nicht direkt auf main arbeiten.
b) Gezielt vormerken: git add pfad/datei. Nicht blind git add -A, sonst landen .env, node_modules, Build-Ordner oder große Dateien im Commit. .gitignore prüfen (node_modules/, dist/, .venv/, __pycache__/, .env).
c) git diff --staged lesen. Steht darin ein Schlüssel, Token oder Passwort: nicht committen, Skill geheimnisse-sicherheit laden.
d) git commit -m "Kurze Beschreibung im Imperativ" (eine Zeile, höchstens etwa 70 Zeichen: was und warum). Eine logische Änderung pro Commit.
e) "Author identity unknown": Name und E-Mail beim Nutzer erfragen, dann nur für dieses Repo setzen: git config user.name "..." und git config user.email "..." (ohne --global).

4. Hochladen (push)
- git push veröffentlicht Arbeit. Nur auf ausdrücklichen Wunsch des Nutzers. Vorher zeigen: git log origin/BRANCH..HEAD --oneline.
- Erster Push eines neuen Branches: git push -u origin branchname.
- Abgelehnt ("rejected", "non-fast-forward"): zuerst git pull --rebase, Konflikte lösen, dann erneut pushen. Niemals --force. Ist es wirklich nötig, nur --force-with-lease und nur mit ausdrücklicher Zustimmung.
- Im autonomen Modus blockiert die App git push. Nicht umgehen (nicht umschreiben, nicht über ein Skript). Schreibe "manuell erforderlich" und nenne dem Nutzer den genauen Befehl.

5. Aktualisieren und Konflikte
a) git fetch, dann git status -sb: zeigt "ahead/behind", sobald der Branch einen Upstream hat (nach git push -u). Bei einem neuen Branch ohne Upstream: git log HEAD..origin/main --oneline listet, was auf main neu dazugekommen ist.
b) git pull --rebase. Bei uncommitteten Änderungen vorher git stash push -m "grund", danach git stash pop.
c) Konflikt: git status zeigt "both modified". Öffne die Datei mit read_file und suche <<<<<<<, ======= und >>>>>>>. Entscheide pro Stelle, was bleibt (im Zweifel ask_user). Entferne ALLE Markierungen mit edit_file, dann git add datei und git rebase --continue (bei merge: git commit). Prüfe danach, ob der Code noch läuft.
d) Verfahren? git rebase --abort bzw. git merge --abort stellt den alten Zustand wieder her.

6. Nur mit ausdrücklicher Zustimmung
Diese Befehle: git reset --hard, git clean -fd, git checkout -- ., git push --force, git branch -D, Verlauf umschreiben. Das vernichtet Arbeit. Sicherer: git stash, ein Sicherungs-Branch (git branch backup-DATUM) oder git restore --staged datei.

7. Nützlich
- Verlauf: git log --oneline --graph -15. Änderungen einer Datei: git log -p -3 -- datei. Zeile zuordnen: git blame -L 10,20 datei.
- Dateien über 50 MB nicht committen (GitHub lehnt über 100 MB ab): Git LFS oder außerhalb des Repos ablegen.
- Windows: Die Warnung "LF will be replaced by CRLF" ist harmlos. Skripte, die in WSL/Linux laufen, brauchen LF: in .gitattributes "*.sh text eol=lf".
- Branches einer Strata-Datenbank (fork, merge in stratadb) sind kein Git: dafür Skill strata-branch-sandbox.
- Fehlt dem Repo ein Remote? git remote -v prüfen; hinzufügen: git remote add origin URL.

Abschluss: Nenne Branch, die letzten Commits (git log --oneline -3) und ob gepusht wurde.
