---
name: wsl-grundlagen
description: Linux-Befehle über WSL ausführen: Prüfen, Skripte, Pfade, Rechte, Speicher. Laden, wenn WSL, Ubuntu, bash oder Linux gebraucht wird.
---

Ziel: Linux-Befehle über WSL (Windows-Subsystem für Linux) zuverlässig aus run_command ausführen.

1. Prüfen
a) run_command (cmd): set WSL_UTF8=1&& wsl -l -v
   Das listet Distributionen und Version. Ohne WSL_UTF8=1 kommt UTF-16: Die Buchstaben erscheinen mit Lücken.
   Nötig ist eine Distribution (z. B. Ubuntu) mit VERSION 2. Fehlt sie: "wsl --install -d Ubuntu" braucht Administratorrechte und meist einen Neustart. Das macht der Nutzer selbst, du erklärst nur. Danach muss er Ubuntu einmal öffnen und Benutzername und Passwort anlegen.
b) Funktionstest: wsl -e bash -c "uname -a; whoami; pwd". Eine bestimmte Distribution wählst du mit -d Ubuntu.

2. Befehle ausführen (Regeln wegen run_command)
- Es gibt keine Tastatureingabe. sudo fragt nach dem Passwort und hängt. Nutze stattdessen root: wsl -u root -e bash -c "apt-get update". Alles nicht-interaktiv: DEBIAN_FRONTEND=noninteractive, apt-get install -y, curl -fsSL, unzip -q.
- Verschachtelte Anführungszeichen (cmd, wsl, bash) gehen leicht schief. Ab mehr als einem einfachen Befehl: Schreibe mit write_file ein Skript (z. B. wsl-setup.sh). Erste Zeile nach der Shebang: set -euo pipefail. Vor jedem Abschnitt ein echo "== Schritt: ...". Dann: wsl -e bash ./wsl-setup.sh
- Das spart auch Freigaben: wsl und bash lassen sich nicht als Programm dauerhaft erlauben, jeder Aufruf braucht die Freigabe des Nutzers. Bündele deshalb Schritte in ein Skript.
- Zeilenenden: Eine Skriptdatei mit CRLF endet mit "bad interpreter: /bin/bash^M". Abhilfe: wsl -e sed -i "s/\r$//" wsl-setup.sh
- Der Arbeitsordner wird mitgenommen: Der Workspace erscheint in WSL als /mnt/c/Users/.... Pfade umrechnen: wsl wslpath -a "C:\Pfad" (nach Linux), wsl wslpath -w /home/NAME/datei (nach Windows).
- Umgebungsvariablen von Windows kommen nicht mit. Setze sie im Skript (export ...). Dauerhafte gehören in ~/.profile (bash -l liest sie; die ~/.bashrc wird in nicht-interaktiven Shells meist übersprungen).
- Lange Aufgaben: timeout im run_command hoch setzen (z. B. 900), Ausgabe in eine Datei leiten (> build.log 2>&1) und mit read_file das Ende lesen.

3. Dateien und Speed
- Das Linux-Dateisystem (/home/NAME/...) ist schnell. /mnt/c/... ist viel langsamer und kennt keine Linux-Rechte (chmod +x wirkt dort nicht richtig). Bei vielen kleinen Dateien (npm, Gradle, git) arbeite im Linux-Home und kopiere nur Ergebnisse zurück in den Workspace: cp datei /mnt/c/... oder rsync -a --exclude node_modules --exclude build quelle/ ziel/
- read_file erreicht nur den Workspace. Liegt etwas im Linux-Home, kopiere es erst dorthin.
- WSL kann Windows-Programme aufrufen (z. B. adb.exe, explorer.exe). So verbindest du beide Seiten.

4. Ressourcen
- "Killed", Gradle oder Node bricht ab: zu wenig Arbeitsspeicher. Prüfen: wsl -e bash -c "free -h; df -h ~". Abhilfe: Datei %UserProfile%\.wslconfig mit
  [wsl2]
  memory=8GB
  swap=8GB
  Danach muss der Nutzer selbst "wsl --shutdown" ausführen. Das tust du nicht (im autonomen Modus ist es gesperrt): sage ihm, was zu tun ist.
- apt oder curl scheitern: erst wsl -e bash -c "ping -c1 1.1.1.1; cat /etc/resolv.conf". Bei VPN ist es oft ein DNS-Problem. Keine Systemdateien umbauen, Nutzer informieren.
- Server in WSL, Aufruf von Windows: localhost wird meist durchgereicht. Sonst die IP aus wsl hostname -I nehmen.

Abschluss: Nenne Distribution und WSL-Version, wo die Dateien liegen (Linux- und Windows-Pfad) und welche Befehle du ausgeführt hast.
