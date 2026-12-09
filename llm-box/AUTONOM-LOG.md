# AUTONOM-LOG – LLM-Box auf 1.0.86 veroeffentlichen

## Ziel
Android-App und GitHub-Repo github.com/ReuschlerIT/LLM-Box auf Version 1.0.86 bringen und
veroeffentlichen (Repo-Commit, Tag 1.0.86, GitHub-Release mit Setup-EXE, Portable-EXE, APK).

## STATUS: ABGESCHLOSSEN
- Quelle war im Workspace bereits 1.0.86 (package.json, UPDATE-Abschnitte 1.0.84/1.0.85/1.0.86,
  neue Dateien mcp.js, projects.js, skills.js, quality.js, settingsgroups.js, i18n-lex-v84/v86.js).
  Repo stand auf 1.0.83 (0ffa09b).
- Android-webapp auf 1.0.86; build.gradle versionCode 86 / versionName 1.0.86-android.
- Neue Desktop-only-Kanäle gekapselt: mcp.* (mcp.js kapselt ueber mcpAvailable()) und ws.mkdir
  (Guard in projects.js projCreate). desktopOnly-Liste in tools-android\check-api.js erweitert.
- Echte Android-Regression behoben: Workspace-Zeile der Einstellungen zeigte nach SMB-Verbindung
  den Pfad nicht mehr an. wsRow() im android-adapter.js traf durch die 1.0.84-Projekttexte
  („Workspace-Ordner" im Hinweistext) die falsche Zeile. Fix: wsRow() jetzt Label-basiert
  (flabel > div beginnt mit „Workspace-Ordner"), konsistent zu injectSmbRow(). Master-Quelle
  tools-android\android-adapter.js + webapp-Kopie. Test (test-ui-boot.js) auf dieselbe Label-Regel.
- 16 Build-Patches greifen, alle 11 Prueflaeufe 0 Fehler (UI-Boot 77 geprueft), check-api keine
  fehlenden Kanale. discover.js-Platzhalter bereits 192.0.2.50.
- Bereinigte Build-Kopie frisch auf 1.0.86 (tmp-clean-setup-86.txt), eigene Quelle sauber.
- Artefakte gebaut + gescannt (alle sauber): APK 11.552.419 B (versionCode 86), Setup 84.113.002 B,
  Portable 83.870.745 B, app.asar 450 Dateien 5 Fundstellen (0 kritisch).
- Repo-Abgleich (tmp-repo-apply.ps1). Commit 035077b (63 Dateien), git push origin main. Tag 1.0.86
  gesetzt + gepusht (ls-remote bestaetigt 035077b). Historien-Scan: 0 personenbezogene Fundstellen.
- GitHub-Release 1.0.86 mit 3 Assets. Online verifiziert: Asset-Groessen exakt, README/package.json
  zeigen 1.0.86. URL: https://github.com/ReuschlerIT/LLM-Box/releases/tag/1.0.86
- Aenderungen.md Abschnitt 118 (Workspace + Repo), AUTONOM-LOG aktualisiert.

## FAKTEN
- Repo C:\GIT-LLM-BOX\LLM-Box, URL https://github.com/ReuschlerIT/LLM-Box.git, gh eingeloggt ReuschlerIT.
- Build-Kopie C:\LLM-Box-build. main linear, normaler push ohne force.
- Artefakte: android\app\app_build\outputs\apk\debug\app-debug.apk; llm-box\dist\LLM Box Setup 1.0.86.exe;
  llm-box\dist\LLM Box 1.0.86.exe. Release-Assets: C:\GIT-LLM-BOX\release-assets-86.
- Android-Bau: C:\LLM-Box-build\android mit Gradle 8.13 (JAVA_HOME Eclipse Adoptium jdk-21,
  ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk). Windows: cd C:\LLM-Box-build\llm-box && npm run dist.
- Scan-Pflicht: scan-persoenlich.js braucht --max fuer EXEs/APK. git history: scan-git-historie.js.
- Achtung: write_file legt tmp-Dateien oft unter LLM-Box\llm-box\ an, nicht im Workspace-Stamm.

## OFFEN (nicht Teil des Veroeffentlichens)
- Windows-Programm installieren/starten (nur gebaut + gescannt). MCP mit echtem REA-Server testen.
  Geraetetest der APK (MCP/Projekte/Entdecker als Desktop-only-Hinweise).
