---
name: python-umgebung
description: Python installieren und ausführen: venv, pip, Skripte, Fehler. Laden bei jedem Auftrag mit Python, pip, venv oder .py-Dateien.
---

Ziel: Python so einrichten und starten, dass es beim nächsten Mal genauso läuft.

1. Prüfen. check_tool für python, py (Windows), pip, uv. Unter Windows kann "python" nur ein Platzhalter des Microsoft Store sein. Teste deshalb wirklich: run_command "py --version" bzw. "python --version". Erscheint "Python was not found; run without arguments to install from the Microsoft Store", ist Python NICHT installiert.

2. Installieren (nur wenn es fehlt, über install_tool mit Freigabe). Windows: winget, Paket Python.Python.3.12. Linux/WSL: apt-Pakete python3, python3-venv, python3-pip. Wähle die Version nach den Bibliotheken: Für KI-Pakete (torch, transformers usw.) ist oft 3.11 oder 3.12 sicherer als die neueste. "No matching distribution found" heißt meist: Version oder Plattform passt nicht. Dann in der Paket-Doku nachsehen.

3. Pro Projekt eine virtuelle Umgebung (isoliert, nichts am System geht kaputt).
   Windows: py -3.12 -m venv .venv
   Linux/WSL: python3 -m venv .venv
   KEIN "activate": Jeder run_command ist eine neue Shell, die Aktivierung ginge verloren. Rufe stattdessen die Programme der Umgebung direkt auf:
   Windows: .venv\Scripts\python.exe    Linux/WSL: .venv/bin/python

4. Pakete installieren. Immer über "python -m pip", nie ein loses "pip" (es könnte zu einem anderen Python gehören):
   .venv\Scripts\python.exe -m pip install -r requirements.txt
   oder einzeln: ... -m pip install paketname
   Danach prüfen: ... -c "import paketname; print(paketname.__version__)"
   Abhängigkeiten festhalten: ... -m pip freeze > requirements.txt (oder nur die direkt genutzten Pakete von Hand eintragen: kürzer und lesbarer).
   Ist uv vorhanden, geht es viel schneller: uv venv, uv pip install -r requirements.txt, uv run skript.py.

5. Ausführen: .venv\Scripts\python.exe -u skript.py
   - -u schaltet die Zwischenspeicherung ab, damit die Live-Ausgabe sofort Text zeigt.
   - Windows: davor set PYTHONUTF8=1&& (cmd), sonst UnicodeEncodeError bei Umlauten oder Emoji.
   - Es gibt keine Tastatureingabe: input() hängt. Übergib Werte per Argument (argparse), Umgebungsvariable oder Datei.
   - Skills mit eigenen Skripten (file-reader, office-*, pdf-tools, strata-*): Pakete in dieselbe .venv installieren und die Skripte mit deren Python aufrufen (`.venv\Scripts\python.exe scripts/NAME.py`).
   - Setze ein Zeitlimit (timeout). Bei langen Läufen (Training, große Downloads) zuerst ein Mini-Lauf (1 Epoche, 10 Beispiele). Ausgabe in eine Datei leiten (> log.txt 2>&1) und dort nachsehen.

6. GPU und PyTorch. Zuerst nvidia-smi: Sieht das System die GPU? Den passenden Installationsbefehl für torch holst du per web_search/fetch_url von pytorch.org (Get Started), nicht aus dem Gedächtnis: Die CUDA-Varianten ändern sich. Prüfen: ... -c "import torch; print(torch.__version__, torch.cuda.is_available())". False trotz GPU heißt: CPU-Version installiert oder Treiber zu alt. Kündige Downloads von mehreren GB vorher an.

7. Typische Fehler
   - ModuleNotFoundError: falsches Python (nicht das der .venv) oder Paket fehlt. Prüfe den Pfad im Aufruf und: ... -c "import sys; print(sys.executable)".
   - "externally-managed-environment" (Linux/WSL): weder --break-system-packages noch sudo pip. Nutze die venv.
   - "Microsoft Visual C++ 14.0 or greater is required": Das Paket baut aus dem Quelltext. Probiere zuerst eine andere Version mit fertigem Wheel (pip install --only-binary :all: paketname). Build Tools nur nach Rückfrage.
   - SSL- oder Verbindungsfehler: Netz, Proxy oder VPN. Nutzer informieren, die Zertifikatsprüfung nicht abschalten.
   - PermissionError oder WinError 5: Datei ist von einem anderen Programm gesperrt. Nicht als Administrator erzwingen.

8. Tests. pytest in die Umgebung installieren, Dateien tests/test_*.py, Lauf: ... -m pytest -q. Behebe immer zuerst die erste Fehlermeldung und lasse dann neu laufen. Jede neue Funktion bekommt mindestens einen Test für den Normalfall und einen für einen Randfall (leere Eingabe, Grenzwert).

9. Projektstruktur: Paketordner oder src/, tests/, requirements.txt (oder pyproject.toml), .gitignore mit .venv/, __pycache__/ und .env, dazu eine README mit den Zeilen "Einrichten" und "Starten".

Abschluss: Nenne die Python-Version, den Pfad des Interpreters, die installierten Hauptpakete und den genauen Startbefehl.
