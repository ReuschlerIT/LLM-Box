# Update: Version 1.0.36

Datum: 10. November 2026 · Vorgängerversion: 1.0.32

Dieses Update behebt, dass der Monitor bei der **Strata-Desktop-App** „Antwort 200“ und „Offline“ anzeigte, obwohl das Modell geladen war. Dazu kommen ein **Monitor-Dock** unter dem Workspace-Panel, funktionierende Knöpfe „Modell laden“ und „Entladen“ für die Desktop-App und eine korrigierte obere Leiste.

## Neu

### Monitor unter dem Workspace-Panel
- Neuer Button **„Monitor“** in der oberen Leiste (neben „Server“). Er blendet unter dem Dateibaum eine kompakte Live-Anzeige ein oder aus: Zustand, Modell, Kontextfüllung, Tempo (mit Verlauf), GPU-Last, VRAM, Temperatur, Leistung, Arbeitsspeicher.
- Im Dock öffnet das Chip-Symbol das Fenster „Server & Monitor“, das Kreuz blendet das Dock aus. Der Button „Server“ und das Fenster bleiben unverändert.
- Dock und Fenster nutzen **dieselbe Abfrage**. Die Einstellung wird gespeichert (`server.dock`, Standard: aus).
- **Schutz:** Das Dock fragt nur lokale oder private Adressen ab oder die unter „Zielrechner“ ausdrücklich gewählte Verbindung. Cloud-Verbindungen werden nie still abgefragt, damit der API-Schlüssel nicht dauerhaft an fremde Server geht. Es pausiert bei geschlossenem Panel, ausgeschaltetem Dock und verstecktem Fenster.
- Bei einer Fensterbreite unter etwa 1100 Pixel ist das rechte Panel ausgeblendet. Dann öffnet der Button das Fenster.

### Strata-Desktop-App
- Die Desktop-App bietet unter ihrem Host-Port (Standard 47831) die Oberfläche und die Schnittstelle `/v1`, aber **kein `/metrics`**. Die LLM Box erkennt das und liest die Daten von `/api/native` und `/api/monitor`.
- Anzeige: „Online · geladen“, „Entladen“ oder „Modell nicht verfügbar“. Enthält die Instanz eine Metrik im Format des Modell-Servers, wird sie vollständig angezeigt. Sonst nennt der Monitor die Datenquelle.
- **Modell laden und Entladen** funktionieren über die App-API:
  - Entladen: `POST /api/native/instances/<id>/unload` (mit Rückfrage)
  - Laden: `POST /api/native/resume`, ersatzweise `POST /api/native/operations` mit `{"kind":"load","args":{"model":"<id>"}}`
  - Danach wartet die App bis zu 30 Minuten auf den Zustand „bereit“. Eine abgestürzte Instanz wird vorher entladen. Ist schon ein Modell geladen, passiert nichts. Bei mehreren installierten Modellen erscheint eine Auswahlliste.
- Tab **„Konfiguration“**: Statt „Konfiguration nicht lesbar: HTTP 200“ erklärt die App, dass die Desktop-App ihre Run-Konfiguration nicht über HTTP bereitstellt, und öffnet auf Wunsch die App-Oberfläche. Die Konfigurationsdatei wird bewusst **nicht** bearbeitet (sie enthält eigene Schlüssel der App wie `user_args`).

### Fehlersuche
- **Webseite statt Daten:** Liefert ein Server HTML statt JSON, nennt die Meldung, was kam (Webseite, Prometheus-Text, JSON ohne bekannte Felder), mit Anfang der Antwort und der abgefragten Adresse.
- **Port-Suche:** Zeigt die Verbindung nur auf die Oberfläche, sucht der Monitor auf diesem Rechner nach einer Strata-API (Ports 8080, 8190, 8081, 8000) und bietet an, die Verbindung umzustellen (mit Rückfrage). Es wird **kein API-Schlüssel** an fremde Ports gesendet, und entfernte Rechner werden nicht abgesucht.
- **„Verbindung genau prüfen“** zeigt zusätzlich den Anfang der Antworten, fragt bei der Desktop-App `/api/native`, `/api/monitor` und `/api/health` ab (mit Feldnamen, ohne Werte) und vergleicht Antworten mit und ohne Schlüssel.
- **Statusleiste:** Links unten steht zusätzlich „Modell geladen“ oder „Modell entladen“, wenn der Server das über `/v1/status` oder `/health` meldet.

## Verbessert
- **Monitor-Fenster:** Liefert die Datenquelle keine Messwerte, werden leere Kacheln, die Tabellen „Letzte Anfragen“ und die VRAM-Reserve ausgeblendet.
- **Rückfall bei fehlendem `/metrics`:** Der Monitor nutzt `/v1/status` und `/health` jetzt auch bei geladenem Modell. Vorher galt der Server dann fälschlich als offline. Hüllformate wie `{"data": …}` werden ausgepackt.
- **Modellliste:** Liefert der Server eine Webseite oder Text statt JSON, steht eine verständliche Meldung statt „Unexpected token <“ (das war der Grund für die rote Statusleiste).
- Anfragen des Monitors, der Modellliste und der Diagnose senden `Accept: application/json`.
- **Dokumentation:** README und Handbuch neu gefasst, neue Screenshots im dunklen und hellen Design. Im Handbuch sind zwei Aussagen korrigiert: Strata erzeugt nicht in jedem Fall bei jedem Start einen neuen Schlüssel (laut Release-Notizen von Strata 0.2.3 bleibt er bis `--new-key` erhalten), und ein falscher Schlüssel wird mit 401 beantwortet, nicht mit einer Webseite.

## Behoben
- **Obere Leiste:** „Server“, „Monitor“ und „Unteragenten“ wurden bei schmalem Hauptbereich rechts abgeschnitten. Ursache waren feste Mindestbreiten der Auswahlfelder (`#sel-conn` 130 px, `#sel-model` 150 px). Jetzt zeigen die drei Buttons bei einem Hauptbereich unter 1100 Pixel nur das Symbol (Tooltip bleibt), und die Auswahlfelder schrumpfen. Vermessen: Bei einem Hauptbereich von 712 Pixel (Fenster 1260 px, Panel offen) passen alle Buttons hinein.
- **Monitor „Offline“ trotz geladenem Modell** bei der Desktop-App (siehe oben).
- **„Antwort 200“** ohne erkennbare Ursache: Die Meldung nennt jetzt Art und Anfang der Antwort.

## Geänderte Dateien

| Datei | Änderung |
|---|---|
| `renderer/js/server.js` | App-Host-Anbindung, Laden/Entladen, Monitor-Dock, Port-Suche, HTML-Erkennung, Konfigurations-Hinweis, Ausblenden leerer Kacheln |
| `renderer/js/llm.js` | Modellliste erkennt HTML und Nicht-JSON, `Accept`-Header |
| `renderer/js/settings.js` | Diagnose „Verbindung genau prüfen“ erweitert, neue Einstellung `server.dock` |
| `renderer/js/app.js` | Button „Monitor“, Dock im Workspace-Panel, Statusleiste „Modell geladen/entladen“ |
| `renderer/index.html` | Button „Monitor“ |
| `renderer/styles.css` | Dock, Kopfleiste (Symbole bei schmalem Hauptbereich, Auswahlfelder schrumpfen) |
| `package.json` | Version 1.0.36 |
| `README.md`, `docs/HANDBUCH.md` | Neu gefasst |
| `docs/screenshots/` | Neu: `01-chat`, `05-monitor`, `08-monitor-dock`, `09-desktop-app`, `10-konfiguration-desktop-app`, jeweils `-dunkel` und `-hell`. Entfernt: `01-chat.png`, `05-monitor.png`, `06-hell.png` |

`main.js`, `preload.js` und `docs.js` sind unverändert.

## Geprüft und nicht geprüft

**Geprüft** (mit simulierten Servern und Oberflächen, ohne Strata-Hardware):
- Monitor-Logik: 14 Fälle (u. a. HTML, Prometheus-Text, Fehler-JSON, 401, nicht erreichbar, Hüllformate), 7 App-Host-Fälle, 4 Fälle der Port-Suche (inkl. Prüfung, dass kein Schlüssel an fremde Ports geht)
- Laden und Entladen: 7 Abläufe (mit und ohne `resume`, abgestürzte Instanz, Doppelstart, kein Modell installiert, Modellauswahl)
- Monitor-Dock: 19 Prüfungen (Darstellung, Schutzregeln, Button), dazu ein Start der echten App-Logik ohne Fehler
- Die App wurde unter Electron 33 mit simulierten Strata- und Ollama-Servern gestartet. Daraus stammen die Screenshots. Dabei wurden der Fehler in der oberen Leiste gefunden und die Höhe der Chat-Ansicht geprüft.

**Nicht geprüft:**
- Die Anbindung der **Desktop-App**: Adressen und Feldnamen (`/api/native`, `/api/monitor`, `/api/native/resume`, `/api/native/operations`, `/api/native/instances/<id>/unload`) stammen aus öffentlichen Strata-Tickets (u. a. #4973, #4726, #4289, #3402, PR #4651) und nicht aus einer echten Desktop-App. Ob die Instanz Messwerte wie Geschwindigkeit und GPU liefert, ist offen. Ob die App für diese Aufrufe den API-Schlüssel der Verbindung akzeptiert, ist ebenfalls offen. Bei 401 erscheint eine eindeutige Meldung.
- Die Windows-Anwendung selbst. Die Screenshots entstanden unter Linux mit der Schrift Inter statt Segoe UI. Das Arbeitsverzeichnis im Screenshot (`C:\Projekte\kundenportal`) ist ein Demo-Wert, alle Daten sind Demo-Daten.
- Die Screenshots `02-live-powershell`, `03-freigabe`, `04-unteragenten` und `07-rueckfrage` sind unverändert aus der früheren Version (nur dunkles Design).

Rückmeldungen von echten Strata-Rechnern sind willkommen: Zeigt der Monitor bei der Desktop-App leere Kacheln oder lehnt die App das Laden ab, hilft der Text aus Einstellungen → Verbindungen → „Verbindung genau prüfen“ (ohne API-Schlüssel).

## Update einspielen

1. Dateien dieses Release in das Repository kopieren (gleiche Pfade). Veraltet und zu löschen: `docs/screenshots/01-chat.png`, `05-monitor.png`, `06-hell.png`.
2. `npm install` ist nur nötig, wenn sich Abhängigkeiten geändert haben. In diesem Update ist das nicht der Fall.
3. App starten (`start.bat`). Das Dock ist standardmäßig aus: Button „Monitor“ in der oberen Leiste.
4. Für eine neue EXE: `build-exe.bat` (die Version 1.0.36 steht in `package.json`).

Bestehende Einstellungen, Verbindungen und Chats bleiben erhalten. Neu ist nur der Eintrag `server.dock` in den Einstellungen.
---

# Update-Chronik ab Version 1.0.37

Die folgenden Abschnitte setzen die obige Beschreibung (Version 1.0.36) fort und führen jede
veröffentlichte Version bis zur aktuellen **1.0.80** auf – chronologisch aufsteigend, damit zu jeder
Version nachvollziehbar ist, was sich geändert hat.

Hinweise zur Lesart:
- „Windows“ = die Desktop-Anwendung, „Android“ = die Handy-App (eigene Versionsnummern mit dem
  Zusatz `-android`). Wo eine Änderung in beiden gilt, steht das dabei.
- Beispiele sind neutral gehalten (`D:\MeinProjekt`, `192.0.2.x` – Dokumentationsadresse nach RFC 5737).
- „Nicht bestätigt“ bedeutet: der Stand wurde nur mit Syntaxprüfung oder Simulation geprüft, nicht in
  einer echten Fenster-Oberfläche bzw. nicht am Gerät.
- **1.0.69 und 1.0.70** haben keinen Änderungsabschnitt: Beide Stände existierten (die Datei `package.json` trug 1.0.70), ihre Änderungen wurden hier nicht festgehalten und lassen sich aus dem Stand allein nicht rekonstruieren.
- **1.0.71 und 1.0.72** wurden als Zwischenstände ausgeliefert (`LLM-BoxV71.zip`, `LLM-BoxV72.zip`), trugen aber noch 1.0.70 in `package.json` und in der Titelleiste. Die Versionsnummer wurde erst mit 1.0.73 auf den tatsächlichen Stand gesetzt.
- Zwei Nummern sind Lücken, und das ist so richtig so: **1.0.53** hat keinen eigenen Änderungsabschnitt
  (nur Nachweise, dass dieser Stand existierte) und **1.0.64** wurde nie als Windows-Version gebaut –
  die Nummer gibt es nur auf dem Handy. Beide sind der Vollständigkeit halber aufgeführt.

| Version | Kurz gesagt |
|---|---|
| 1.0.37 | Monitor-Dock mit Verlaufsdiagrammen, Kopfleiste schneidet nichts mehr ab |
| 1.0.38 | App reagiert wieder, wenn das Fenster minimiert oder verdeckt ist |
| 1.0.39 | Statusanzeige neben „Monitor“ springt nicht mehr in der Breite |
| 1.0.40 | „Stoppen“ erwischt auch abgelöste Hintergrundprozesse (Gradle-Daemon) |
| 1.0.41 | Nachricht vormerken, während die KI noch antwortet |
| 1.0.42 | Programm-Karte wartet nicht mehr auf Hintergrundprozesse |
| 1.0.43 | Helles Design als Standard, Chat wechseln während die KI arbeitet, Mitscrollen repariert |
| 1.0.44 | Chats auf mehreren Rechnern (gemeinsamer Ordner, Konflikt-Schutz) |
| 1.0.45 | Keine automatisch angelegten Verbindungen mehr |
| 1.0.46 | Einzige Vorgabe heißt „Strata_API“ |
| 1.0.47 | Neuer Standard-System-Prompt (Agent-Prompt, ohne personenbezogene Pfade) |
| 1.0.48 | Pausieren/Fortsetzen und „Kontext leeren“ statt neuer Chat |
| 1.0.49 | Stopp-Knopf wirkt jetzt immer (harter Abbruch inkl. laufender Suche) |
| 1.0.50 | Rechtschreibprüfung und Rechtsklick-Menü im Eingabefeld |
| 1.0.51 | Paralleles Chat-Speichern schlägt nicht mehr fehl, Eingabefeld springt nicht |
| 1.0.52 | Übertragung auf die Android-App: QR-Bildfolge und JSON-Export |
| 1.0.53 | (kein eigener Änderungsabschnitt belegt) |
| 1.0.54 | „Im WLAN anbieten“ repariert (zwei Fehler behoben) |
| 1.0.55 | Übernommene Einstellungen sind sofort wirksam |
| 1.0.56 | WLAN-Angebot ist mehrfach hintereinander nutzbar |
| 1.0.57 | Abgleich-Rhythmus wählbar (2 Sekunden bis 30 Minuten) |
| 1.0.58 | Gesperrte Chat-Metadaten gelten nicht mehr als gelöscht |
| 1.0.59 | Sehr große Chats: fensterweiser Aufbau, rund 50× schnellerer Aufbau |
| 1.0.60 | Abgleich-Kette kann sich nicht mehrfach aufbauen |
| 1.0.61 | Windows-Freigabe als Arbeitsordner, Zugangsdaten wandern mit |
| 1.0.62 | Handy scannt QR-Codes selbst mit der Kamera |
| 1.0.63 | Gemapptes Netzlaufwerk wird zur echten Freigabe aufgelöst |
| 1.0.64 | (nur Android: Kamera-Vorschau und Scan-Abbruch) |
| 1.0.65 | Einheitliche Kopfzeile auf dem Handy; Windows = Veröffentlichungsstand |
| 1.0.66 | Sprachen Deutsch/Englisch/Französisch vollständig, weniger Abbrüche der KI, Modellprofil für IQ3/Q3, neues Raster der Einstellungen |
| 1.0.67 | Sprachauswahl beim allerersten Start |
| 1.0.68 | Claude-Anbindung (Anthropic-API) als eigener Verbindungstyp |
| 1.0.69 | (nicht dokumentiert, siehe „Hinweise zur Lesart“) |
| 1.0.70 | (nicht dokumentiert, siehe „Hinweise zur Lesart“) |
| 1.0.71 | Modellauswahl zeigt alle installierten Strata-Modelle; Klick auf Dateien im Workspace-Panel einstellbar (öffnen, anhängen, nachfragen, im Ordner zeigen) |
| 1.0.72 | Live-Ansicht: Chats in Echtzeit auf einem zweiten Gerät (Windows und Android), schreibgeschützt |
| 1.0.73 | Funktionen & Ansicht (alles ein-/ausschaltbar), neu gegliederte Einstellungen, Prompts, Assistenten, Gedächtnis, Wissenssammlungen, Websuche, Vorlesen, Chats ordnen; Live-Ansicht mit Long-Polling und Fernsteuerung |
| 1.0.74 | LLM Box Hub: Chats und Antworten auf einem Linux-/Windows-Server |
| 1.0.75 | Rechtschreibprüfung Französisch |
| 1.0.76 | MIT-Lizenz, Drittanbieter-Hinweise, Bezug zu anderen Projekten in der README |
| 1.0.77 | Websuche ohne eigenen Server (DuckDuckGo, Brave, Wikipedia, SearXNG) |
| 1.0.78 | Websuche mit Tavily, Serper, Exa |
| 1.0.79 | Fehler behoben: Suchanbieter und Live-Schalter sprangen zurück |
| 1.0.80 | Autonomer Modus (auch über Nacht), Grenzen einstellbar |
| 1.0.81 | Eingabeleiste: gleich große einzeilige Knöpfe, Autonom-Leiste oben im Chat, Abschluss-Prüfung (finish_task), kein falscher „nicht weitergearbeitet“-Hinweis |

---

# Update: Version 1.0.37

Vorgängerversion: 1.0.36 · Windows

## Verbessert
- **Obere Leiste:** Der Knopf „Monitor“ wurde bei schmaler Leiste abgeschnitten. Unterhalb von etwa
  1400 Pixel Breite zeigen „Unteragenten“, „Server“ und „Monitor“ nur noch das Symbol (bei
  Unteragenten zusätzlich den Zähler), die Beschriftung bleibt im Tooltip. Die Auswahlfelder für
  Verbindung und Modell dürfen etwas schmaler werden.
- **Monitor-Dock:** Alle Kacheln mit Messreihe zeigen jetzt ein Verlaufsdiagramm – GPU-Auslastung,
  VRAM, GPU-Temperatur, GPU-Leistung und Arbeitsspeicher; bisher gab es den Verlauf nur beim Tempo.
- Liefert der Server für einen Wert keinen Verlauf, sammelt die LLM Box die Messwerte selbst
  (die letzten 90 Abfragen).
- Sinnvolle Achsen: Temperatur 20 bis 100 °C, Leistung bis zum Limit der Grafikkarte – damit die
  Kurve nicht flach wirkt. Gilt auch im Fenster „Server & Monitor“.

## Geänderte Dateien
`renderer/styles.css`, `renderer/js/server.js`, `package.json` (Version 1.0.37)

---

# Update: Version 1.0.38

Vorgängerversion: 1.0.37 · Windows

## Behoben
- **App reagierte nicht mehr, wenn das Fenster minimiert oder verdeckt war.** Ursache: Chromium
  drosselt standardmäßig Timer und Darstellung in Fenstern ohne Fokus (spart sonst Akku und CPU).
  Lief gerade ein Werkzeug wie `run_command` mit PowerShell, produzierte der Hauptprozess im
  Hintergrund weiter Ausgaben, während die Oberfläche – inklusive beider Stopp-Knöpfe – stark
  verzögert oder gar nicht mehr reagierte.

## Behoben durch
- Drei Chromium-Schalter vor dem App-Start (`disable-background-timer-throttling`,
  `disable-backgrounding-occluded-windows`, `disable-renderer-backgrounding`) und
  `backgroundThrottling: false` im Fenster selbst. Die App
  bleibt im Hintergrund voll reaktionsfähig. Nebenwirkung: etwas mehr CPU, wenn im Hintergrund
  tatsächlich etwas läuft; normaler Leerlauf ist nicht betroffen.

## Geänderte Dateien
`main.js`, `package.json` (Version 1.0.38)

---

# Update: Version 1.0.39

Vorgängerversion: 1.0.38 · Windows

## Behoben
- **Die Statusanzeige neben „Monitor“ sprang in der Breite.** Der Text („Bereit“, „Liest den Prompt“,
  „Antwortet“, …) hatte je nach Länge eine andere Breite, dadurch verschob die Oberfläche bei jedem
  Statuswechsel sichtbar ihre Knöpfe. Die Anzeige hat jetzt eine feste Breite (158 px); zu langer
  Text wird mit „…“ abgeschnitten statt die Breite zu ändern.

## Verbessert
- Ist der Text abgeschnitten, zeigt ein Tooltip beim Überfahren den vollständigen Status – im kleinen
  Monitor-Dock ebenso wie im Fenster „Server & Monitor“.

## Geänderte Dateien
`renderer/styles.css`, `renderer/js/server.js`, `package.json` (Version 1.0.39)

---

# Update: Version 1.0.40

Vorgängerversion: 1.0.39 · Windows

## Behoben
- **„Stoppen“ wirkte bei manchen Programmen nicht**, gemeldet am Beispiel eines Android-/Gradle-Builds:
  Die Oberfläche zeigte „Vom Nutzer abgebrochen“, der Build lief aber weiter. Ursache: Programme wie
  Gradle starten bewusst einen Hintergrund-Daemon, der sich vom aufrufenden Skript löst. Windows’
  `taskkill /T` verlässt sich auf eine eigene Baum-Logik und kann solche Prozesse übersehen.

## Behoben durch
- `killTree()` ermittelt auf Windows zusätzlich selbst alle Nachkommen-Prozess-IDs (über die
  ParentProcessId, beliebig tief) und beendet jeden einzeln, statt sich nur auf `taskkill /T` zu
  verlassen. Ergänzung aus der Dokumentation: Wer Gradle-Probleme von vornherein vermeiden will, kann
  im eigenen Build-Skript `--no-daemon` ergänzen.

## Geänderte Dateien
`main.js`, `package.json` (Version 1.0.40)

---

# Update: Version 1.0.41

Vorgängerversion: 1.0.40 · Windows

## Neu
- **Nachricht vormerken, während die KI noch antwortet.** Eine neue Nachricht kann jetzt trotzdem
  abgeschickt werden (Knopf oder Eingabetaste). Sie wird nicht sofort gesendet, sondern als
  vorgemerkter Chip im Eingabebereich angezeigt („wird gesendet, sobald die KI fertig ist“) und
  automatisch abgeschickt, wenn die laufende Antwort beendet ist.

## Verbessert
- Der Senden-Knopf zeigt während der Generierung das Stopp-Symbol **nur noch bei leerem Feld**. Steht
  Text oder ein Anhang im Feld, zeigt er das Senden-Symbol mit dem Tooltip „Vormerken“ – Stoppen bleibt
  über den leeren Knopf also weiterhin möglich.
- Die Eingabetaste blockiert während der Generierung nicht mehr mit einem Hinweistext, sondern merkt
  denselben Text vor.
- Über das Kreuz am Vormerk-Chip lässt sich die Nachricht jederzeit zurück ins Eingabefeld holen –
  nichts geht verloren.
- Sicherheitsnetz: Die vorgemerkte Nachricht ist an den Chat gebunden, in dem sie geschrieben wurde,
  und kann nicht versehentlich in einem anderen Chat landen.

## Geänderte Dateien
`renderer/index.html`, `renderer/js/app.js`, `renderer/styles.css`, `package.json` (Version 1.0.41)

---

# Update: Version 1.0.42

Vorgängerversion: 1.0.41 · Windows

## Behoben
- **Programm-Karte blieb auf „wartet auf Ausgabe“ stehen, obwohl der Befehl fertig war** (z. B.
  `BUILD SUCCESSFUL`, Exit 0), und Stopp half nicht. Ursache: Die App wartete auf das Ereignis
  `close`. Das kommt erst, wenn alle Ausgabe-Leitungen geschlossen sind – ein Gradle-Daemon oder
  ähnlicher Hintergrundprozess erbt diese Leitungen und hält sie offen.

## Behoben durch
- Als Abschluss gilt jetzt „exit“ plus 1,5 Sekunden Frist zum Auslesen der Restausgabe. Danach werden
  die Leitungen geschlossen und das Ergebnis geliefert; der Daemon darf im Hintergrund weiterlaufen.
- Stopp und Zeitlimit liefern spätestens nach 1,2 Sekunden ein Ergebnis, auch wenn ein Nachzügler die
  Leitungen offen hält. Dasselbe gilt für Strata-Aufträge.

## Geänderte Dateien
`main.js` (`runProc`, Strata-Auftrag), `package.json` (Version 1.0.42)

---

# Update: Version 1.0.43

Vorgängerversion: 1.0.42 · Windows

## Neu
- **Chats wechseln, während die KI arbeitet.** Die Antwort läuft im Hintergrund weiter – auch laufende
  Programme, Rückfragen und Freigaben. Beim Zurückwechseln erscheint alles wieder (streamende Antwort,
  laufende Programm-Karten, offene Karte). Im anderen Chat kann normal gelesen und geschrieben werden;
  eine dort abgeschickte Nachricht wird vorgemerkt. Intern sind Speichern, Freigaben pro Chat und
  Unteragenten jetzt an den Chat gebunden, in dem die KI läuft – nicht an den angezeigten. Es läuft
  weiterhin höchstens eine Antwort gleichzeitig (ein lokales Modell bedient eine Anfrage nach der
  anderen).
- **Punkte in der Seitenleiste** zeigen den Zustand eines Chats: blau pulsierend = KI arbeitet,
  orange = wartet auf dich, grün = neue Antwort fertig.

## Geändert
- **Das helle Design ist Standard** (neue Installationen und „Zurücksetzen“); Fensterfarbe und
  Titelleiste passen dazu. Beim ersten Start dieser Version wird ein früher gespeichertes „Dunkel“
  einmalig auf Hell gesetzt – jede spätere eigene Wahl bleibt erhalten.

## Behoben
- **Weiße Rechtecke im hellen Design:** Die halbtransparente Hintergrund-Ebene des Chat-Bereichs wurde
  auch ohne gesetztes Hintergrundbild gezeichnet, was auf manchen Grafikkarten als weiße Kacheln
  erschien. Die Ebene gibt es jetzt nur noch bei gesetztem Bild, der Filter nur bei Unschärfe größer 0.
- **Mitscrollen hielt grundlos an:** Die App stoppte das Mitlaufen, sobald die Scroll-Position sich nach
  oben verschob – egal warum. Das passiert aber auch von selbst, wenn Inhalt schrumpft (Live-Karte wird
  durch die zugeklappte Karte ersetzt, Programm startet oder endet). Jetzt zählt nur eine echte
  Nutzerbewegung (Mausrad, Scrollleiste, Touch, Tasten). Zusätzlich beobachtet die App die Größe von
  Chat und Programmausgabe und bleibt unten, wenn Inhalt wächst – auch bei vielen Zeilen auf einmal.

## Geänderte Dateien
`renderer/index.html`, `renderer/js/settings.js`, `renderer/js/app.js`, `renderer/js/livetools.js`,
`renderer/js/subagents.js`, `main.js`, `renderer/styles.css`, `package.json` (Version 1.0.43)

---

# Update: Version 1.0.44

Vorgängerversion: 1.0.43 · Windows

## Neu: Chats auf mehreren Rechnern
- Chats können in einem **gemeinsamen Ordner** liegen (Netzlaufwerk, NAS, Cloud-Ordner). Angelegt wird
  der Unterordner `LLM-Box-Chats`. Einstellungen, Verbindungen und Zugangsdaten bleiben je Rechner
  getrennt.
- Pro Chat zwei Dateien: `<id>.json` (Inhalt) und `<id>.meta.json` (Titel, Zeit, Revision, Gerät,
  „arbeitet gerade“). Die frühere gemeinsame `index.json` entfällt – sie wäre bei zwei Rechnern ständig
  kollidiert. Bestehende Datenstände werden beim ersten Start automatisch um Meta-Dateien ergänzt.
- **Konflikt-Schutz:** Hat ein anderer Rechner einen Chat geändert, seit dieser Rechner ihn zuletzt
  gelesen hat, wird nichts überschrieben. Die eigene Fassung wird als Kopie „Titel (Konflikt …)“
  gespeichert. Ist der Ordner nicht lesbar (Netzlaufwerk getrennt), wird nichts als gelöscht behandelt.
- Änderungserkennung alle 3 Sekunden, nur wenn ein gemeinsamer Ordner aktiv ist.
- **Fortschritt über Rechner hinweg:** Während die KI auf einem Rechner antwortet, speichert sie nach
  jedem Schritt und setzt alle 45 Sekunden ein Lebenszeichen. Andere Rechner zeigen den Fortschritt
  Schritt für Schritt und melden über dem Eingabefeld „Auf <Rechner> arbeitet die KI gerade“; Senden ist
  dort bis zum Ende gesperrt. Ohne Lebenszeichen (Absturz) endet die Sperre nach 3 Minuten.
- Neue Einstellung: **Einstellungen → Daten → „Chats auf mehreren Rechnern“** (Ordner wählen, lokale
  Chats kopieren, wieder nur lokal). Auf jedem Rechner denselben Ordner wählen.

## Geänderte Dateien
`main.js`, `preload.js`, `renderer/js/app.js`, `renderer/index.html`, `renderer/styles.css`,
`renderer/js/settings.js`, `package.json` (Version 1.0.44)

---

# Update: Version 1.0.45

Vorgängerversion: 1.0.44 · Windows

## Geändert
- Die Vorgaben „Ollama (lokal)“ und „LM Studio“ werden **nicht mehr automatisch angelegt**. Neue
  Installationen starten ohne Verbindung; angelegt wird sie unter Einstellungen → Verbindung →
  „+ Verbindung hinzufügen …“. Die Vorlagen (Ollama, LM Studio, Strata, llama.cpp, vLLM, OpenAI,
  OpenRouter, Groq, Eigene) bleiben als Auswahl erhalten.
- „Mindestens eine Verbindung muss bleiben“ entfällt – es können alle entfernt werden. Die erste
  angelegte Verbindung wird automatisch die aktive; ohne Verbindung zeigt der Editor einen Hinweis.
- „Einstellungen zurücksetzen“ entfernt ebenfalls alle Verbindungen.

## Verbessert
- Ohne Verbindung läuft die App fehlerfrei: Statusanzeige „Keine Verbindung“, Senden weist auf die
  fehlende Verbindung hin, und beim Start ohne Verbindung öffnen sich die Einstellungen direkt auf dem
  Reiter „Verbindung“. Bereits gespeicherte Verbindungen bleiben unverändert und lassen sich einzeln
  entfernen.

## Geänderte Dateien
`renderer/js/settings.js`, `renderer/js/app.js`, `package.json` (Version 1.0.45)

---

# Update: Version 1.0.46

Vorgängerversion: 1.0.45 · Windows

## Geändert
- Die einzige vorgegebene Verbindung heißt jetzt **„Strata_API“** (OpenAI-kompatibel,
  `http://localhost:8080/v1`, Denk-Modus „Chat-Template“). „Ollama (lokal)“ und „LM Studio“ sind keine
  Vorgabe mehr; weitere Verbindungen legt der Nutzer selbst an. Gilt auch für „Einstellungen zurücksetzen“.

## Verbessert
- Einmalige Bereinigung beim ersten Start: bereits gespeicherte, **unveränderte** Einträge „Ollama
  (lokal)“ und „LM Studio“ werden entfernt, „Strata_API“ ergänzt, falls es den Namen noch nicht gibt.
  Selbst geänderte oder umbenannte Verbindungen bleiben unangetastet. Die Absicherung „keine Verbindung
  vorhanden“ aus der Vorgängerversion bleibt bestehen.

## Geänderte Dateien
`renderer/js/settings.js`, `renderer/js/app.js`, `package.json` (Version 1.0.46)

---

# Update: Version 1.0.47

Vorgängerversion: 1.0.46 · Windows

## Geändert
- Der **Standard-System-Prompt** ist jetzt der Agent-Prompt (Sprache, Werkzeuge, Autonomie,
  Unteragenten, Chronik-Datei, Arbeitsweise). Entfernt wurden alle nutzerspezifischen Angaben:
  persönliche Pfade, der Abschnitt „Kontext dieses Projekts“ und projektbezogene Ordnerverweise. Die
  Überschrift der Chronik-Regel heißt jetzt „ÄNDERUNGEN.MD“ (passend zum Dateinamen).

## Verbessert
- Einmalig beim ersten Start: Steht noch der alte Kurz-Prompt („Du bist ein hilfreicher, präziser
  Assistent …“) oder gar nichts, wird der neue Standard übernommen. Selbst geschriebene Prompts bleiben
  unverändert.

## Geänderte Dateien
`renderer/js/settings.js`, `renderer/js/app.js`, `package.json` (Version 1.0.47)

---

# Update: Version 1.0.48

Vorgängerversion: 1.0.47 · Windows

## Neu
- **Pausieren und Fortsetzen.** Neuer Pause-Knopf neben „Senden“ (nur solange die KI arbeitet) und eine
  Leiste „Pausiert“ mit „Fortsetzen“. Schreibt die KI gerade, wird die Antwort sofort angehalten (Text
  bleibt sichtbar); beim Fortsetzen wird genau dieser Schritt mit demselben Verlauf neu angefragt. Läuft
  ein Programm oder Unteragent, wird er **nicht** abgebrochen – die Pause greift zwischen zwei Werkzeugen
  und vor dem nächsten Schritt. Offene Rückfragen und Freigaben bleiben offen. „Stopp“ funktioniert auch
  aus der Pause heraus (die Teilantwort bleibt als abgebrochen stehen).
- **Kontext-Grenze** (`chat.ctxStart`): Nachrichten vor der Grenze bleiben sichtbar (gedämpft, mit
  Trennlinie „Kontext geleert“), werden der KI aber nicht mehr gesendet. Der Füllstand-Balken zählt nur
  noch den sichtbaren Kontext. Bearbeitet man eine Nachricht vor der Grenze, wird die Grenze zurückgesetzt.

## Geändert
- **„Kontext leeren“ ist der bevorzugte Weg bei vollem Kontext** (Hinweis, Karte der KI, Knopf oben
  rechts). Die Übergabe wird wie bisher erstellt, steht aber als erste Nachricht im selben Chat. Eine
  neue Session bleibt als zweite Schaltfläche erhalten (oben rechts: Umschalt+Klick) und dient als
  Rückfall, wenn Leeren nicht möglich ist (nichts zu leeren, anderer Rechner arbeitet) oder so
  eingestellt.

## Neu (Einstellung)
- „Bei vollem Kontext bevorzugen“: **Kontext leeren** (Standard) oder Neue Session. Gespeicherte
  Einstellungen ohne diesen Wert verhalten sich wie der Standard.

## Geänderte Dateien
`renderer/js/app.js`, `renderer/index.html`, `renderer/styles.css`, `renderer/js/util.js`,
`renderer/js/handoff.js`, `renderer/js/settings.js`, `renderer/js/llm.js`, `package.json` (Version 1.0.48)

---

# Update: Version 1.0.49

Vorgängerversion: 1.0.48 · Windows

## Behoben
- **Der Stopp-Knopf wirkte nicht immer.** Er brach bisher nur den Modell-Stream und per `run_command`
  gestartete Programme ab; die Schleife wartete aber weiter auf Dateiwerkzeuge (zum Beispiel „Text
  suchen“, das im Hauptprozess viele Dateien durchläuft). Solange ein Werkzeug hing, passierte nichts.

## Behoben durch
- Neues Stopp-Signal (`hardStop`): Die Schleife wartet auf Stream, Werkzeuge und Unteragenten nur noch
  bis zum Stopp. Danach endet der Auftrag sofort, auch wenn ein Werkzeug hängt. Alle noch offenen
  Werkzeugaufrufe bekommen das Ergebnis „Vom Nutzer abgebrochen“, damit der Verlauf gültig bleibt (kein
  Aufruf ohne Ergebnis) und der Chat normal weitergeführt werden kann. Wirkt auch während der Pause, bei
  offenen Rückfragen/Freigaben und während die Modell-Antwort läuft.
- Neuer Kanal `ws:abort`: Laufende Dateiwerkzeuge (Textsuche) werden beim Stopp tatsächlich abgebrochen
  und lesen keine weiteren Dateien mehr.

## Nachtrag (keine Programmänderung, Version bleibt 1.0.49)
- Alle Screenshots neu im hellen Standard-Design erstellt; das dunkle Design erscheint in der README nur
  noch einmal unter „Aussehen“.

## Geänderte Dateien
`renderer/js/app.js`, `main.js`, `preload.js`, `docs/HANDBUCH.md`, `package.json` (Version 1.0.49),
`docs/screenshots/`

---

# Update: Version 1.0.50

Vorgängerversion: 1.0.49 · Windows

## Neu
- **Rechtschreibprüfung im Chatfenster.** Falsch geschriebene Wörter im Eingabefeld erhalten die rote
  Wellenlinie (bisher abgeschaltet).
- **Rechtsklick-Menü** mit Rechtschreib-Vorschlägen (bis zu sechs), „Zum Wörterbuch hinzufügen“ sowie
  Ausschneiden/Kopieren/Einfügen/Alles auswählen in Eingabefeldern bzw. Kopieren bei markiertem Text –
  ein solches Menü gab es vorher nicht.
- **Sprachen wählbar:** Deutsch, Englisch oder beide (`applySpell()`). Kürzel werden gegen die
  vorhandenen Wörterbücher abgeglichen (zum Beispiel `de`, `de-DE`, `en-US`, `en-GB`).

## Neu (Einstellungen)
- Standardwerte `spell = { enabled: true, lang: 'de-en' }` und zwei Einstellungen unter Darstellung
  („Rechtschreibprüfung“, „Sprachen der Rechtschreibprüfung“). Gespeicherte Einstellungen ohne diese
  Werte übernehmen den Standard. Die Prüfung wird beim Start und bei jeder Änderung angewandt.

## Hinweis
- Die Wörterbücher lädt die Laufzeitumgebung unter Windows beim ersten Start selbst herunter (Internet
  nötig); danach läuft es lokal. Alle Screenshots zeigen jetzt v1.0.50 in der Titelleiste.

## Geänderte Dateien
`main.js`, `preload.js`, `renderer/index.html`, `renderer/js/settings.js`, `renderer/js/app.js`,
`docs/HANDBUCH.md`, `README.md`, `package.json` (Version 1.0.50), `docs/screenshots/`

---

# Update: Version 1.0.51

Vorgängerversion: 1.0.50 · Windows

## Behoben
- **„Chat konnte nicht gespeichert werden … ENOENT: rename ‚….json.tmp' → ‚….json'“.** Ursache: Jede
  Datei wurde über eine .tmp-Datei mit immer gleichem Namen geschrieben und dann umbenannt. Beim
  Antworten wird der Chat sehr oft gespeichert; überlappen sich zwei Vorgänge, ist die .tmp-Datei beim
  zweiten schon weg. Auf Netzlaufwerken, in Sync-Ordnern oder mit Virenscanner passiert das häufiger.
  Jetzt laufen Schreibvorgänge pro Datei strikt nacheinander (Warteschlange), jeder Vorgang nutzt einen
  eindeutigen .tmp-Namen, bei Fehlern bis zu fünf Wiederholungen mit kurzer Pause und zuletzt direktes
  Schreiben in die Zieldatei.
- **Die Antwort sprang beim Tippen hoch und runter**, während die KI arbeitete. Ursache: Das Eingabefeld
  wurde bei jedem Zeichen kurz auf `height:auto` zusammengeklappt; dadurch änderte sich die Höhe des
  Nachrichtenbereichs, der Browser klemmte die Scroll-Position ab, und das Mitlaufen zog die Ansicht
  wieder nach unten. Jetzt wird die Höhe über ein unsichtbares Spiegel-Feld gemessen und das echte Feld
  nur bei geänderter Zeilenzahl angefasst. Hat der Nutzer hochgescrollt, bleibt seine Leseposition erhalten.

## Geänderte Dateien
`main.js` (`writeJsonAtomic`), `renderer/js/app.js` (`autosize`), `package.json` (Version 1.0.51)

## Nicht bestätigt
- Nur mit Syntaxprüfung geprüft, nicht in einer echten Fenster-Oberfläche.

---

# Update: Version 1.0.52

Vorgängerversion: 1.0.51 · Windows (nur die Windows-Seite; die Android-App war noch nicht Teil dieser Version)

## Neu: Übertragung auf die Android-App
- Neue Einstellungsseite **„Übertragung“** (links zwischen „Daten“ und „Über“).
- `buildTransfer()` als gemeinsamer Baustein für QR-Code und JSON. Enthält alle Einstellungen
  (Verbindungen mit API-Schlüsseln, Modell, Parameter, System-Prompt, Kosten, Darstellung,
  Server/Strata, Workspace-Einstellungen wie Werkzeug-Schritte). Wählbar: Chats (keine / letzte 3 /
  letzte 10 / alle) und Workspace-Textdateien.
- **QR-Bildfolge:** Der Inhalt wird komprimiert und in QR-Bilder zu je 600 Zeichen geteilt, die
  automatisch im Kreis wechseln (1 bis 4 Bilder/s, Pause, Vor/Zurück). Nur Einstellungen ergeben etwa
  6 bis 12 Bilder. Ein einzelner QR-Code fasst höchstens rund 3 KB – „alles“ passt deshalb nur als
  Bildfolge oder JSON-Datei; ab 400 Bildern wird auf JSON verwiesen.
- **JSON-Export:** derselbe Inhalt als Datei (eingerückt, ohne Kürzung) über den Speichern-Dialog.
- Neue IPC-Handler `transfer:info`, `transfer:pack` (Komprimierung plus SHA-256-Prüfsumme) und
  `transfer:wsFiles` (Textdateien des Workspace mit Ignorierliste, Größen- und Mengengrenzen,
  Binärdateien übersprungen). Bridge: `api.transfer`. Neues Format dokumentiert in
  `docs/TRANSFER-FORMAT.md`.

## Grenzen dieser Version
- Nicht übertragen werden gerätebezogene Dinge (Fensterposition, Rechner-Kennung, gemeinsamer
  Chat-Ordner) und der SSH-Schlüssel selbst (nur sein Pfad). Workspace-Dateien gehen nur in der
  JSON-Datei mit, nur als Text. **Einen Import in die Windows-App gab es noch nicht** (nur Export).

## Sicherheitshinweis
- QR-Bilder und JSON-Datei enthalten API-Schlüssel im Klartext; der Hinweis steht im Dialog und im
  Handbuch.

## Geänderte Dateien
`renderer/js/transfer.js` (neu), `main.js`, `preload.js`, `renderer/vendor/qrcode.js` (neu,
qrcode-generator 1.4.4 MIT), `renderer/index.html`, `renderer/styles.css`, `renderer/js/settings.js`,
`docs/TRANSFER-FORMAT.md` (neu), `docs/HANDBUCH.md`, `README.md`, `package.json` (Version 1.0.52)

## Nicht bestätigt
- Geprüft: Syntax, Komprimierung, Prüfsumme, Zerlegung in Bilder, Wiedereinlesen in zufälliger
  Reihenfolge, QR-Erzeugung und Workspace-Auslese in Tests. Nicht geprüft in einer echten
  Fenster-Oberfläche und nicht mit einer echten Handy-Kamera.

---

# Update: Version 1.0.53

Vorgängerversion: 1.0.52 · Windows

**Zur Vollständigkeit:** Für diese Version ist im Projektverlauf **kein eigener Änderungsabschnitt
belegt**. Belegbar ist nur Folgendes:
- Die Quelle war zu diesem Stand bereits 1.0.53, und auf dem Rechner war 1.0.53 installiert
  (Programme-Ordner, gebaut am Morgen des 14. November).
- Enthalten waren zu diesem Zeitpunkt die Einstellungszeile „Max. Werkzeug-Schritte am Stück“
  (`workspace.maxSteps`, Standard 25) und der komplette Reiter „Übertragung“.
- Diese Installation enthielt beide in Version 1.0.54 behobenen Übertragungsfehler (siehe unten).

---

# Update: Version 1.0.54

Vorgängerversion: 1.0.53 · Windows

## Behoben („Im WLAN anbieten“ funktionierte nicht)
- **Fehlermeldung „ReferenceError: z is not defined“ genau beim Klick auf das Angebot.** Ursache: Der
  Handler `transfer:serveStart` berichtete die Größe über `z.length`, obwohl die Komprimierung bei der
  Text-Auslieferung vorher entfernt worden war. Gelöst durch `bytes: Buffer.byteLength(json)`; die
  Anzeige in `transfer.js` nutzt jetzt `r.bytes` mit dem Text „unkomprimiert als Text“.
- **Jeder Abruf antwortete „403 – Token passt nicht“.** Ursache: Die erzeugten Adressen endeten auf
  `#token`. Ein Fragment wird über HTTP aber nie an den Server gesendet. Gelöst durch `mkUrl()` mit
  dem Token als Query-Parameter `?t=` (URL-codiert).

## Geänderte Dateien
`main.js`, `renderer/js/transfer.js`; Build nachgewiesen als Setup und portable Version 1.0.54.

---

# Update: Version 1.0.55

Vorgängerversion: 1.0.54 · Windows (Android-Anteile getrennt genannt)

## Behoben
- **Übernommene Einstellungen waren erst nach einem Neustart wirksam.** Die Einstellungsdatei wurde
  korrekt geschrieben, aber die laufende Oberfläche behielt ihren beim Start geladenen Stand –
  Verbindung, Modell und Werkzeuge blieben sichtbar unverändert. Zusätzlich schrieb der verzögerte
  Speicher-Vorgang (`saveSettings()`, ausgelöst durch `refreshModelInfo()`) kurz danach den alten Stand
  zurück. Nachgewiesen mit einem Vergleichswerkzeug: die Dateien waren identisch, der Fehler lag im
  Neuladen der Oberfläche.

## Neu
- `applyIncomingSettings()` in `renderer/js/app.js`, aufgerufen nach einer Übernahme aus
  `transfer.js`: Verbindung, Modell und Werkzeuge sind danach **sofort** wirksam, ohne App-Neustart.

## Geänderte Dateien
`renderer/js/app.js`, `renderer/js/transfer.js`; Build nachgewiesen als Setup und portable Version 1.0.55.

## Android-Anteil (nicht in Windows)
- Die Übernahme nutzt ein tiefes Zusammenführen statt flachem Ersetzen, damit geräteeigene Schlüssel
  erhalten bleiben; die Rückmeldung nennt übertragene Verbindungen, aktive Verbindung und Modell. Die
  Enter-Regel wird auf dem Handy nicht mehr umgeschrieben (Geräte-Einstellung bleibt).

---

# Update: Version 1.0.56

Vorgängerversion: 1.0.55 · Windows

## Behoben
- **„Im WLAN anbieten“ war nur einmal benutzbar; das zweite Gerät bekam „HTTP 0“.** Ursache: Nach dem
  Abruf wurde nur der HTTP-Dienst geschlossen, das **Rufsignal im WLAN (UDP)** blieb gebunden. Ein
  suchendes Handy fand dadurch die tote Adresse des bereits abgerufenen Rechners und erhielt keine
  Daten.

## Behoben durch
- `stopTransferServe(onlyForServer)` beendet jetzt beide Anteile, und zwar an drei Stellen: nach dem
  Abruf (mit kurzer Verzögerung), beim Ablauf des Zeitlimits und beim manuellen Stoppen. Dasselbe
  Verhalten setzt der Test-Dienst jetzt um, damit der Fehler reproduzierbar bleibt.

## Geänderte Dateien
`main.js`; Build nachgewiesen als Setup und portable Version 1.0.56.

---

# Update: Version 1.0.57

Vorgängerversion: 1.0.56 · Windows (Wirksam in beiden Oberflächen, weil die Einstellungsseite auch im
Android-Build verwendet wird)

## Neu: wählbarer Abgleich-Rhythmus
- Neue Einstellung **„Chats abgleichen alle …“** mit Stufen von 2 Sekunden bis 30 Minuten
  (2 s / 5 s / 10 s / 30 s / 1 min / 5 min / 10 min / 30 min), ohne Neustart wirksam. Der Wert liegt in
  der Abgleich-Konfiguration, nicht in den App-Einstellungen; die Statuszeile zeigt die gewählte Stufe.
- Neuer Kanal `sync:setEvery` mit Bereichsprüfung (1 Sekunde bis 30 Minuten, Standard 2 Sekunden) und
  `sync.get` für den aktuellen Wert.

## Verbessert
- Der bisher feste Drei-Sekunden-Takt ist durch einen **selbst nachplanenden Timer** ersetzt
  (`pollChats()` + `schedulePoll()`). Nur so greift eine längere Einstellung sofort; ein überholter
  Durchlauf plant nicht mehr nach.
- Beim Zurückkehren ins Fenster wird sofort abgeglichen (`focus`-Ereignis des Fensters), damit Änderungen
  von anderen Geräten ohne Wartezeit sichtbar werden.

## Geänderte Dateien
`main.js`, `preload.js`, `renderer/js/settings.js`; Build nachgewiesen als Setup und portable Version
1.0.57. Tests: 170 Prüfungen, 0 Fehler.

## Android-Anteil
- Dieselben Konstanten und Kanäle in der portierten Kernschicht. In dieser Zeit wurde außerdem eine
  zweite, parallel laufende Abgleich-Kette gefunden und mit einer Generations-Marke (`pollGen`) behoben.

---

# Update: Version 1.0.58

Vorgängerversion: 1.0.57 · Windows (Android-Anteile getrennt genannt)

## Behoben
- **Gesperrte Chat-Metadaten galten als „gelöscht“.** Ließ sich eine Meta-Datei nicht lesen (weil ein
  anderes Programm oder ein Netzlaufwerk sie blockiert), verschwand der Chat aus der Liste und die ganze
  Liste wurde neu aufgebaut. Jetzt gilt: Nur „Datei existiert nicht“ ist ein Entfernen, alle anderen
  Fehler gelten als **gesperrt**. `listMetas()` liefert `{ metas, blockiert }`, ein Zwischenspeicher
  (`metaCache`, Schlüssel enthält den Ordner) verwendet im Sperrfall den zuletzt erfolgreich gelesenen
  Stand, und die Liste der entfernten Chats schließt gesperrte IDs ausdrücklich aus. Angepasst wurden
  alle drei Aufrufer (Chatliste, Umzug in einen gemeinsamen Ordner, Abgleich).
- `schedulePoll()` bekam denselben Fix wie die Android-Seite: synchrone Planung plus Generations-Marke,
  damit sich in Windows keine zweite Abgleich-Kette bilden kann.

## Ehrliche Einordnung (aus eigener Messung)
- Der Verdacht, gesperrte Meta-Dateien seien die Ursache für das Zögern großer Chats, wurde **durch
  Messung widerlegt**: Die betroffenen Dateien waren dauerhaft gesperrt und gehörten zu Chats ohne
  zugehörige Chat-Datei – sie flatterten also nicht. Der Fix bleibt sinnvoll (vermeidbarer Neuaufbau,
  richtiger Vergleichswert), war aber nicht die Lösung für die Bremse. Die eigentliche Ursache wurde in
  Version 1.0.59 behoben.

## Geänderte Dateien
`main.js`; Build nachgewiesen als Setup Version 1.0.58. Tests: 53 Prüfungen im Abgleich-Test, 0 Fehler.

## Android-Anteil
- Dieselbe Korrektur in der portierten Kernschicht (dort kommen Fehler als Text zurück, deshalb prüft der
  Code auf den Meldungstext). Zusätzlich behoben: **weißer Block beim Start** – das
  Arbeitsbereichs-Panel startete offen im kopierten HTML und wurde erst nach dem Laden geschlossen; ein
  Build-Patch setzt es jetzt von Anfang an auf geschlossen. Das helle Startthema blieb bewusst erhalten.

---

# Update: Version 1.0.59

Vorgängerversion: 1.0.58 · Windows (gilt auch für Android, weil die Oberfläche in den Android-Build
übernommen wird)

## Behoben / verbessert: sehr große Chats deutlich schneller
- **Ursache der Bremse:** Der Nachrichtenbereich wurde bei jedem Aufbau vollständig geleert und jede
  Nachricht einzeln neu angehängt. Gemessen an einem echten Chat mit 3402 Nachrichten: 2966 Millisekunden
  und rund 110.000 DOM-Knoten pro Aufbau – jeder folgende Layout-Durchlauf war dadurch teuer (Zögern beim
  Öffnen, bei Panel-/Dock-Änderungen und beim Übergeben an die KI).
- **Neu: fensterweiser Aufbau.** Aufgebaut werden nur die sichtbaren Nachrichten
  (`MSG_VOLL = 60`, `MSG_KOMPAKT = 200`, `MSG_SCHRITT = 100`); weiter oben stehen kompakte Zeilen und
  eine Sammelzeile „ältere anzeigen“. Dazu ein Scrollpositions-Halt, damit die Ansicht beim Nachladen
  nicht springt.
- **Gemessener Erfolg:** dieselben 3402 Nachrichten jetzt in 60 Millisekunden und rund 2760 Knoten; am
  größten echten Chat (13 MB, 3487 Nachrichten) bleibt der Aufbau konstant bei etwa 2755 Knoten.
- Entlastend gemessen: Tippen war nicht die Ursache – 100 Tastenanschläge bei 3402 Nachrichten kosten
  149 Millisekunden, es wird pro Tastendruck nicht neu gerendert.

## Geänderte Dateien
`renderer/js/app.js`, `renderer/styles.css`; Build nachgewiesen als Setup Version 1.0.59 (der Fix war in
1.0.58 noch nicht enthalten).

## Wichtiger Nebenbefund
- Ein großer Teil der gemeldeten Bremse stammte davon, dass eine **alte installierte Version** ohne diese
  Korrekturen in Benutzung war – nachgewiesen durch Vergleich der Paketinhalte. Diagnose vor weiteren
  Änderungen: erst die installierte Version prüfen.

## Android-Anteil
- Version 1.0.59-android auf beiden Geräten installiert; weißer Startblock beseitigt; Testsuite zu diesem
  Stand 191 Prüfungen, 0 Fehler.

---

# Update: Version 1.0.60

Vorgängerversion: 1.0.59 · Windows

## Behoben
- **Nachträgliche Generations-Marke im Abgleich nachgebaut.** Die Dokumentation beschrieb sie, der
  Windows-Code hatte sie nicht: Ein überholter Abgleich-Durchlauf konnte erneut nachplanen und damit eine
  zweite Kette erzeugen. Jetzt plant ein Durchlauf nur weiter, wenn er noch zur aktuellen Generation
  gehört; dazu eine abgefangene Fehlerkette, damit ein fehlgeschlagener Durchlauf die Kette nicht beendet.

## Ehrliche Einordnung
- Wirkt nur beim Wechsel des Abgleich-Rhythmus während eines laufenden Abgleichs. Es war **nicht** die
  Ursache der Chat-Bremse (die war schon in 1.0.59 behoben).

## Geändert / geprüft
- Neuer Regressionstest für den Abgleich-Timer (Prüflauf 8 der Testsuite). Zu diesem Stand: 208
  Prüfungen, 0 Fehler. Zusätzlich gemessen: CPU-Leerlauf 1,2 %, kein Flattern der Chatliste,
  Paketinhalt byte-genau vergleichbar.

## Geänderte Dateien
`main.js`; Build nachgewiesen als Setup Version 1.0.60 (im Paket verifiziert). Auf dem Rechner blieb
zunächst 1.0.59 in Benutzung.

## Android-Anteil
- Die Android-Version wurde bewusst **nicht** erhöht: die portierte Kernschicht hatte diesen Fix bereits.

---

# Update: Version 1.0.61

Vorgängerversion: 1.0.60 · Windows (Windows-Seite erstmals)

## Neu: Windows-Freigabe als Arbeitsordner
- Eigener Speicher für Freigabe-Zugangsdaten unter `%APPDATA%\LLM Box` (`smb.json`, getrennt von den
  App-Einstellungen). Helfer `smbHostOf()` und `smbPartsOf()` zerlegen eine UNC-Adresse; neue Kanäle:
  Zugangsdaten holen/speichern, für die Übertragung bereitstellen, bekannte Rechner auflisten und eine
  Verbindung **prüfen**. Bridge: `api.smb`.
- Neue Zeile im Reiter „Workspace & Dateien“: Adresse, Benutzer, Domain, Passwort und der Knopf
  **„Verbinden & übernehmen“** – ein Netzlaufwerk wird direkt als Arbeitsordner genutzt, ohne Kopieren.

## Neu bei der Übertragung
- Das Feld `smb` überträgt Rechner, Freigabe, Unterordner, UNC-Pfad, Benutzer, Domain und Passwort mit
  (Haken „Netzwerkordner (SMB) samt Zugangsdaten“), mit Rückmeldung nach der Übernahme.

## Behoben
- **Workspace-Dateien wanderten im WLAN-Weg bisher nie mit.** Ursache: Der Auslieferungsdienst rief den
  Baustein ohne die Option für Workspace-Dateien auf. Jetzt wird er wie beim QR- und JSON-Weg mit allen
  Inhalten gebaut.

## Geänderte Dateien
`main.js`, `preload.js`, `renderer/js/settings.js`, `renderer/js/transfer.js`; Build nachgewiesen als
Setup Version 1.0.61 (enthält noch nicht den eigenen QR-Scan).

## Android-Anteil
- Dieselben Freigabe-Kanäle in der portierten Kernschicht; das Handy gibt bewusst **kein** Passwort
  heraus. Übernahme-Reihenfolge überarbeitet; Version 1.0.61-android auf beiden Geräten installiert.

---

# Update: Version 1.0.62

Vorgängerversion: 1.0.61 · Windows (die neue Scan-Funktion wirkt nur auf dem Handy)

## Neu (nur Android wirksam)
- **Die App scannt QR-Codes selbst mit der Handy-Kamera**, ohne zusätzliche QR-App. Eingebaut wurde ein
  QR-Decoder in das Web-Bundle; dazu `scanQr()`, `qrVerwerten()` und der Knopf „QR-Code scannen …“.
  Erkannt wird die Adresse des WLAN-Angebots ebenso wie eine mehrteilige Bildfolge; fremde Codes werden
  nur angezeigt, nicht übernommen. Kamera-Berechtigung und -Vorschau sind im Manifest vorbereitet.

## Verbessert
- Der Hilfetext „… mit einer beliebigen QR-App lesen“ wurde durch eine zutreffende Beschreibung ersetzt.
  In der Windows-Oberfläche erscheint der Scan-Knopf bewusst nicht (dort wird gescannt, nicht angeboten).

## Behoben
- **Die Kamera blieb nach einem Abbruch belegt** und der Scan-Knopf dauerhaft ausgegraut: Der Suchlauf
  stoppt jetzt sofort und gibt die Kamera frei.

## Geänderte Dateien
`webdeps/bundle-entry.js`, `renderer/js/transfer.js`, `renderer/js/util.js`; Build nachgewiesen als Setup
und portable Version 1.0.62 (im Paketinhalt verifiziert; auf dem Rechner war zunächst eine ältere Version
in Benutzung). Neuer Prüfstand für den QR-Scan mit 47 Prüfungen.

## Android-Anteil
- Version 1.0.62-android auf beiden Geräten installiert, Kamera-Berechtigung am Gerät bestätigt. Ein
  Java-Fehler beim Einbau (Ressourcen werden als Zeichenketten übergeben) wurde behoben. Dokumentation:
  `docs/TRANSFER-FORMAT.md` beschreibt den Netzwerkordner ab 1.0.61 und den eigenen QR-Scan ab 1.0.62.

---

# Update: Version 1.0.63

Vorgängerversion: 1.0.62 · Windows (Android-Korrekturen im selben Build)

## Behoben
- **Ein gemapptes Netzlaufwerk wurde als Rechner fehlgedeutet.** Aus einem als Laufwerksbuchstaben
  eingebundenen Netzlaufwerk wurde ein frei erfundener Rechner namens „Y:“ abgeleitet – die Übergabe des
  Netzwerkordners scheiterte daran. Neu in `main.js`: `uncOfLaufwerk()` fragt die echte Freigabe ab
  (Windows-Abfrage für Laufwerkszuordnungen, Rückfall über die Konsolenabfrage), `smbPartsAufgeloest()`
  nutzt sie, und der Kanal `smb:resolve` stellt sie der Oberfläche bereit. Die Zerleger lehnen einen
  einzelnen Laufwerksbuchstaben jetzt ausdrücklich ab; „Verbinden & übernehmen“ und „Prüfen“ arbeiten mit
  der aufgelösten Freigabe.

## Behoben (Android-Anteil, im selben Build enthalten)
- **Der Scan-Dialog schloss nie** – er wurde über den falschen Mechanismus beendet (Rückgabe des
  Dialogobjekts statt Aufruf von `close`).
- **Der Knopf blieb ausgegraut**, wenn der Dialog über Kreuz oder Escape geschlossen wurde (der
  Abschluss wurde nicht ausgeführt).
- Ein durch den Test gefundener Programmierfehler (`const`-Variable später zugewiesen) wurde entfernt.

## Geänderte Dateien
`main.js`, `preload.js`, `renderer/js/util.js`; Build nachgewiesen als Setup Version 1.0.63 (im
Paketinhalt verifiziert). Neuer Prüfstand für Übernahme und Scan mit 36 Prüfungen; Stand der Suite zu
diesem Zeitpunkt: 9 Prüfläufe, 291 Prüfungen, 0 Fehler.

## Wichtiger Hinweis aus der Praxis
- Ohne hinterlegte Freigabe-Zugangsdaten kann die Übernahme eines Netzwerkordners nicht gelingen (die
  Anmeldung wird abgelehnt). Zugangsdaten gehören nicht in das Repository.

---

# Update: Version 1.0.64

**Zur Vollständigkeit:** Für Windows ist **kein eigener Build und kein Änderungsabschnitt belegt** – die
Nummer 1.0.64 existiert nur als Android-Version (`1.0.64-android`). Die Windows-Änderungen dieses Zeitraums
stecken in 1.0.63.

## Android-Anteil (1.0.64-android)
- **Schwarze Kamera-Vorschau** auf manchen Handys behoben. Ursache war nicht die Berechtigung, sondern
  eine Wiedergaberegels der App: Die Vorschau durfte ohne Nutzeraktion nicht starten. Behoben durch die
  entsprechende Einstellung am Web-View (nachgemessen an einer Geräte-Sonde mit korrekter Auflösung).
- Abbruch eines Scans gibt die Kamera wieder frei; der Scan-Knopf bleibt nicht dauerhaft ausgegraut.
- Der Scan-Dialog bleibt nicht mehr stehen.

---

# Update: Version 1.0.65

Vorgängerversion: 1.0.63 (Windows) bzw. 1.0.64-android · Windows und Android

## Android
- **Einheitliche Kopfzeile:** Der Knopf „Modelle neu laden“ ist auf dem Handy nicht mehr sichtbar –
  Modelle werden beim Start, bei einem Verbindungswechsel und beim Schließen der Einstellungen ohnehin
  neu geladen. Die Kopfzeile bleibt dadurch einzeilig statt zweizeilig (gemessen: 168 px → 87 px), die
  Auswahlfelder bleiben unverändert lesbar. Der Knopf wird nur ausgeblendet, nicht aus dem Aufbau
  entfernt, weil ihn andere Stellen der Oberfläche direkt ansprechen; die Breitenberechnung der Kopfzeile
  rechnet ihn nicht mehr ein.
- Der Verbindungstest in den Einstellungen empfiehlt nicht mehr einen Knopf, den es auf dem Handy nicht
  gibt (eigener Hinweis).

## Windows
- Diese Version ist im Wesentlichen der **Veröffentlichungsstand**: Aufbau aus einer bereinigten Quelle,
  Geräte-Sonden zur Fehlerdiagnose entfernt, Beispielwerte und Platzhalter neutralisiert. Neue
  Funktionen kamen für Windows nicht hinzu.

## Geänderte Dateien (Android-Anteil)
`tools-android/android.css`, `tools-android/android-adapter.js`; Version in `android/app/build.gradle`
auf 1.0.65-android gesetzt, Windows-Version in `package.json` auf 1.0.65. Stand der Testsuite:
10 Prüfläufe, 297 Prüfungen, 0 Fehler – die Suite läuft damit auch auf einem Rechner ohne gemapptes
Netzlaufwerk durch.

---

# Update: Version 1.0.66

Vorgängerversion: 1.0.65 · Windows (Oberfläche, wirkt über den Android-Build auch auf dem Handy)

Diese Version macht die **Sprachauswahl Deutsch / English / Français** vollständig, behebt die
**vorzeitigen Abbrüche der KI im Werkzeugmodus** bei kleinen, stark quantisierten Modellen (z. B. IQ3) und
bringt ein **einheitliches Raster für alle Einstellungen**. Grundlage ist der Vergleich mit dem Archiv
`llm-box63` (Diff `llm-box-v67.diff`, kumulativ); die Sprachschicht war dort bereits angelegt, aber unvollständig und
fehlerhaft.

## Neu

### Sprachauswahl (Deutsch, English, Français)
- **Einstellungen → Darstellung → „Sprache der App“.** Die Sprache gilt für die gesamte Oberfläche:
  Beschriftungen, Knöpfe, Hilfetexte, Dialoge, Statuszeile, Tooltips, Fehler- und Statusmeldungen, das
  Server-Fenster, die Übertragung und die Platzhalter im Eingabefeld. Die KI antwortet ebenfalls in dieser
  Sprache (Systemprompt und Werkzeugbeschreibungen gibt es in allen drei Sprachen).
- Die Sprachnamen in der Auswahl bleiben immer in der eigenen Sprache stehen („Deutsch“, „English“, „Français“).
- **Chat-Inhalt wird nie übersetzt.** Nachrichten, Code und Dateivorschauen bleiben, wie sie geschrieben wurden;
  die Knöpfe und Hinweiskarten darin werden übersetzt.
- Das Wörterbuch umfasst jetzt **1.036 Einträge und 150 Muster** (Texte mit eingebetteten Werten, z. B.
  Zahlen und Fehlermeldungen) mit je englischer und französischer Fassung. Neu ist die Datei
  `i18n-lex-full.js` mit rund 590 zusätzlichen Einträgen (Server & Monitor, Übertragung, Einstellungen,
  Fehlermeldungen, Farbschema, Nachrichten-Fußzeile, Statuszeile, Menüs, Werkzeugbeschreibungen).
- Die Übersetzung erkennt jetzt auch **mehrzeilige Tooltips** (Zeile für Zeile), **mehrsätzige Hilfetexte**
  (Satz für Satz) und zusammengesetzte Meldungen (bekannte Bruchstücke werden ersetzt).
- Reine KI-Texte (Übergabe-Prompts, Rückmeldungen der Werkzeuge an das Modell) sowie Eigennamen und
  technische Begriffe bleiben bewusst unübersetzt.

### Modellprofil für kleine, stark quantisierte Modelle (IQ3/Q3)
- Neues Auswahlfeld **„Modellprofil“** mit Knopf „Profil anwenden“ unter *Einstellungen → Modell &
  Parameter*. Zwei Profile: „Kleines / stark quantisiertes Modell (IQ3/Q3)“ und „Standard (große oder
  Cloud-Modelle)“.
- **Profil IQ3:** Temperatur 0,3 · Top-P 0,9 · Top-K 20 · Min-P 0,05 · Wiederholungsstrafe 1,0 ·
  Max. Antwortlänge 12288 · Arbeitskontext-Obergrenze 64000 · Kontext-Budget 80 % · letzte
  Werkzeug-Ergebnisse 4 · Übergabe-Hinweis ab 60 % · 40 Werkzeug-Schritte am Stück · 8 Schritte je Unteragent.
- Das IQ3-Profil ist der **Standard für neue Installationen**. Bestehende Installationen bekommen es beim
  ersten Start **genau einmal** (Merker `profileIq3V65`); danach gelten die eigenen Werte. Das Standard-Profil
  setzt die früheren Werte zurück (Temperatur 0,7, Top-K 40, Wiederholungsstrafe 1,1, 25 Schritte).
- Steht eine Verbindung auf „Sampling dem Server überlassen“, wirken Temperatur, Top-K und Co. nicht; dann
  zählen nur die Kontext- und Schritt-Werte.
- **Neu: Arbeitskontext-Obergrenze (Tokens)** unter *Workspace & Dateien* (Einstellung
  `workspace.ctxSoftCap`, Standard 64000, 0 = nur das Server-Fenster zählt).
- **Kurzer System-Prompt und kurze Werkzeugbeschreibungen im IQ3-Profil.** Der ausführliche Standard-Prompt
  kostete mit Bausteinen und Werkzeugdefinitionen rund **4.000 Tokens je Anfrage** (System ≈ 1.560, Werkzeuge
  ≈ 2.420), bevor die Aufgabe beginnt. Die Kurzfassung (Deutsch, Englisch, Französisch) braucht rund
  **2.500 Tokens** (System ≈ 680, Werkzeuge ≈ 1.860), also etwa 1.400 weniger. Das Profil „Standard“ behält die
  ausführlichen Texte. Bewusst weggelassen sind zwei Anweisungen, die kleinen Modellen schaden: „mehrere
  parallele Unteragenten statt seriell“ (die Berichte füllen den Hauptkontext) und „Änderungen.md zu Beginn
  komplett lesen“ (die Datei wird schnell mehrere tausend Zeilen lang); stattdessen wird nur das Ende gelesen.
- **Der Standard-Prompt folgt der Sprache.** Das Feld „System-Prompt“ zeigte bisher immer den deutschen Text,
  obwohl beim Senden eine andere Fassung ging. Ein **unveränderter** Standard-Prompt wird jetzt bei
  Sprachwechsel, Profilwechsel und beim Start durch die Fassung für Sprache und Profil ersetzt, sodass das Feld
  zeigt, was tatsächlich gesendet wird. **Eigene Prompts bleiben unberührt** (sie bekommen nur die Sprachregel).
  Neuer Knopf **„Standard-Prompt wiederherstellen“** (*Modell & Parameter*). Bestehende Installationen werden
  einmalig angeglichen (Merker `promptSyncV66`).

## Behoben

### KI bricht im Werkzeugmodus ab
- **Ursache 1:** Die automatische Aufforderung „Du hast einen nächsten Schritt angekündigt“ erkannte nur
  Antworten, die auf „:“, „…“ oder „...“ endeten. Abgebrochene Antworten endeten aber auf einen Punkt
  („Ich baue jetzt den Test.“) und wurden nie nachgefasst. `looksUnfinished()` erkennt Ankündigungen jetzt
  auch mit Punkt (Deutsch, Englisch, Französisch), ignoriert Rückfragen, lange Antworten und
  Abschlussmeldungen („Ich habe …“, „Fertig“). Die Aufforderung wird bis zu **3 Mal** in Folge gesendet
  (vorher 2) und steht in der Sprache der Oberfläche.
- **Ursache 2:** Komprimierung (80 %) und Übergabe-Hinweis (70 %) richteten sich nach dem **Server-Fenster**.
  Bei einem großen Fenster (z. B. 262k) griffen sie erst bei etwa 180k Tokens, weit über der Grenze, ab der
  stark quantisierte Modelle Werkzeugaufrufe vergessen und Details erfinden. Sie richten sich jetzt nach dem
  kleineren Wert aus Server-Fenster und Arbeitskontext-Obergrenze (`effCtx()`).
- **Ursache 3:** Der Systemprompt enthielt keine Regel gegen „ankündigen ohne handeln“. Neuer Baustein
  (`actHint`, in drei Sprachen): Schritte nie nur ankündigen, ohne Werkzeugaufruf nur bei vollständig
  erledigter Aufgabe oder Rückfrage, keine Dateinamen, Schlüssel oder Texte erfinden – vorher lesen.

### Sprachschicht
- **Leere, hängende Oberfläche in Englisch/Französisch:** Der Beobachter, der Texte beim Einfügen übersetzt,
  bekam seine eigenen Änderungen zurückgemeldet, setzte dabei den Merker für den Originaltext auf `null`, und
  `T(null)` lieferte einen leeren Text. Der Knoten wurde geleert, löste die nächste Meldung aus und so weiter
  (Endlosschleife). Jetzt merkt sich jeder Knoten den zuletzt selbst geschriebenen Text und ignoriert dessen
  Rückmeldung. Der Wechsel Deutsch → Englisch → Französisch → Deutsch stellt das Fenster wieder exakt her.
- **Abbruch mitten in der Übersetzung:** Ein `TypeError` bei losgelösten Textknoten (`parentElement` ist
  `null`) brach den Rest eines Beobachter-Stapels ab; einzelne Texte blieben deshalb deutsch.
- **Muster ohne Endanker** schnitten den Rest eines Satzes ab (z. B. „… Chat(s) kopiert, 2 waren schon
  vorhanden“). Sechs Muster in `i18n-lex.js`, `-hints.js`, `-settings.js` und `-extra.js` korrigiert.
- **Platzhalter im Eingabefeld** („Nachricht schreiben … (Dateien per Drag & Drop oder Strg+V)“) blieb
  deutsch, weil Eingabefelder (`textarea`) komplett übersprungen wurden. Platzhalter und Tooltips werden
  jetzt übersetzt; der eingetippte Inhalt bleibt unangetastet.

### Einstellungen
- **Absturz im Reiter „Daten“:** Steht beim Abgleich-Rhythmus ein Wert ohne exakte Stufe (z. B. 3000 ms), brach
  `syncEveryRow()` mit einem `TypeError` ab, weil die Suche mit einer Zahl statt einem Objekt startete.

## Verbessert

### Einstellungen: einheitliches Raster
- **Dialog größer** (bis 1120 × 800 Pixel); die Navigation ist breiter, Reiternamen brechen nicht mehr um.
- **Zwei Spalten pro Zeile:** links Beschriftung und Hilfetext (nimmt die restliche Breite, Umbruch erst am
  Zeilenende, nicht mehr nach etwa fünf Wörtern), rechts eine Steuerungsspalte fester Breite (höchstens
  380 Pixel, bei schmalerem Fenster 46 % der Reiterbreite, mindestens 300 Pixel).
- **Alle Eingabefelder, Auswahlfelder und Knöpfe** haben dieselbe Breite, 36 Pixel Höhe, gleiche Rundung und
  Schrift. Gemessen über alle Reiter, drei Sprachen und zwei Fensterbreiten (1280 und 1100 Pixel): je Reiter
  exakt gleiche Breite, kein seitliches Überlaufen.
- **Reiter „Verbindungen“:** Die Liste steht als Chip-Leiste über dem Formular statt links in einer
  schmalen Restspalte, das Formular nutzt die volle Breite.
- **Farbzeilen** sind ein festes Raster (Farbe, Hex-Wert, „Standard“-Knopf, Regler, Deckkraft); bei der
  Akzentfarbe stehen Regler und sechs Farbpunkte in einer Reihe.
- **Zeilen mit mehreren Feldern** (Netzwerkordner): gleichmäßiges 3-Spalten-Raster. Beim Workspace-Ordner
  behalten Pfadtext und Knopf ihre natürliche Breite.
- **Schmale Fenster:** Unter 640 Pixel Reiterbreite eine Spalte, unter 760 Pixel Fensterbreite
  Vollbild-Dialog mit Symbol-Navigation (gilt auch für die Handy-Oberfläche).
- Die Änderungen stehen als **eigener Block am Ende von `styles.css`**; bestehende Zeilen sind unverändert,
  weil der Android-Build in dieser Datei feste Textstellen sucht.

## Geänderte Dateien
`renderer/js/i18n.js` (+70/−8), `renderer/js/i18n-lex-full.js` (neu, +693), `renderer/js/i18n-lex-ctx.js`
(neu), `renderer/js/i18n-lex.js`, `i18n-lex-hints.js`, `i18n-lex-settings.js`, `i18n-lex-extra.js` (je
Mustern korrigiert), `renderer/js/i18n-prompts.js` (Baustein `actHint`), `renderer/js/app.js` (+32/−6:
Erkennung von Ankündigungen, `effCtx()`, Nachfass-Text je Sprache, einmalige Profil-Anwendung beim Start),
`renderer/js/handoff.js` (Füllstand nach wirksamem Fenster), `renderer/js/settings.js` (Profile,
Auswahlfeld, Arbeitskontext-Obergrenze, Abgleich des Standard-Prompts, Knopf „Standard-Prompt
wiederherstellen“, Sprachnamen geschützt, Korrektur `syncEveryRow()`), `renderer/js/i18n-prompts.js`
(Kurzfassungen von Prompt, Bausteinen und Werkzeugbeschreibungen), `renderer/js/i18n.js` (Werkzeugbeschreibungen
je Profil),
`renderer/index.html` (zwei Skripte eingebunden), `renderer/styles.css` (+101, nur angehängt),
`GEAENDERTE-DATEIEN.txt` (Protokoll). **Hinweis zur Versionsnummer:** `package.json` steht auf **1.0.66**
(die Nummer 1.0.65 ist in dieser Chronik schon vergeben); eine Android-Version müsste beim Bauen
entsprechend gesetzt werden.

## Geprüft und nicht geprüft
- **Geprüft** (simulierter Browser mit Attrappe der Electron-Schnittstelle, echte `index.html` und alle
  Skripte): Start ohne Fehler; Wechsel Deutsch → Englisch → Französisch → Deutsch ergibt das Hauptfenster
  Byte für Byte wieder; alle 8 Einstellungsreiter, 4 Server-Reiter, Strata-Import, Denken- und
  Freigabe-Menü und ein Chat mit Werkzeugkarten, Fehler- und Hinweisleiste: **0 deutsche Reste** in Englisch
  und Französisch (übrig bleiben nur Eigennamen und technische Begriffe). Profilwerte, Profilwechsel per
  Knopf, Sprachauswahl und der Abgleich des Standard-Prompts (neue und bestehende Installation, eigener
  Prompt, Profilwechsel, Wiederherstellen-Knopf) wurden getestet. Die Erkennung von Ankündigungen wurde an 20 Beispielsätzen
  geprüft (12 echte Abbrüche, 8 Abschlüsse/Rückfragen).
- **Layout** in Chromium geprüft (Screenshots und Messung, auch dunkles Design, Server-Fenster und
  700-Pixel-Fenster).
- **Nicht geprüft:** ein echtes Electron-Fenster, Meldungen, die nur bei echten Serverfehlern erscheinen
  (übersetzt, aber nicht am Bildschirm gesehen), und die **Android-Oberfläche** (WebView). Die
  Android-Build-Patches in `build-android.ps1` konnten nicht gelaufen werden; sie melden fehlende Suchtexte
  laut. Ob das IQ3-Profil mit dem kurzen Prompt die Abbrüche im Dauerbetrieb tatsächlich verringert, zeigt erst der Einsatz.

---

# Update: Version 1.0.67

Vorgängerversion: 1.0.66 · Windows (Oberfläche, wirkt über den Android-Build auch auf dem Handy)

## Neu
- **Sprachauswahl beim allerersten Start.** Beim ersten Aufruf der Anwendung erscheint ein Dialog „Sprache
  wählen · Choose your language · Choisissez votre langue“ mit **Deutsch, English und Français**. Er ist
  dreisprachig und wird nie übersetzt.
  - **Nur beim ersten Start:** Der Dialog erscheint nur, wenn noch nie Einstellungen gespeichert waren (neue
    Installation). Bestehende Installationen sehen ihn nicht und behalten ihre Sprache.
  - **Vorschlag nach Systemsprache** (hervorgehoben, Fokus darauf): Deutsch → Deutsch, Französisch →
    Français, jede andere Sprache → English. Bedienung per Klick, Enter oder Pfeiltasten.
  - **Nicht wegklickbar:** Escape und ein Klick neben den Dialog schließen ihn nicht; der Fokus bleibt im
    Dialog (das Eingabefeld holt sich beim Start sonst den Fokus). So wird die Wahl nicht übersehen.
  - **Die Wahl gilt sofort für alles:** Oberfläche, Antwortsprache der KI und der Standard-Prompt (in der
    gewählten Sprache, kurz im IQ3-Profil). Sie wird **sofort gespeichert**, nicht erst nach der
    Verzögerung des normalen Speicherns, und beim nächsten Start erscheint der Dialog nicht mehr.
  - Beim allerersten Start entfällt die Hinweismeldung zum Modellprofil (die Werte sind dort ohnehin schon
    der Standard).
  - Später änderbar unter *Einstellungen → Darstellung → Sprache der App* (Hinweis steht im Dialog).

## Geänderte Dateien
`renderer/js/settings.js` (`showLanguageChooser()`, `applyProfileOnce(silent)`), `renderer/js/app.js`
(Erkennung des ersten Starts in `init()`), `renderer/styles.css` (neuer Block am Dateiende),
`package.json` (Version 1.0.67), `GEAENDERTE-DATEIEN.txt` (Protokoll).

## Geprüft und nicht geprüft
- **Geprüft** (Chromium, echte `index.html`): Dialog nur beim allerersten Start; Vorschlag nach Systemsprache
  (Englisch, Deutsch, Französisch, Spanisch → English); Escape und Hintergrundklick schließen nicht;
  Pfeiltasten, Enter und Klick; die Wahl wird sofort gespeichert und setzt Oberfläche und Prompt; Neustart
  ohne Dialog; bestehende Installation ohne Dialog; kein Hinweis-Toast; helles und dunkles Design.
  Alle früheren Prüfungen (Übersetzung, Profil, Prompt, Raster) laufen weiter fehlerfrei.
- **Nicht geprüft:** ein echtes Electron-Fenster und die Android-Oberfläche. Auf dem Handy muss der
  Speicher beim ersten Start ebenfalls „leer“ melden, damit der Dialog erscheint.

---

# Update: Version 1.0.68

Vorgängerversion: 1.0.67 · Windows und Android (gemeinsame Oberfläche)

## Neu
- **Claude (Anthropic) als eigener Verbindungstyp.** Voreinstellung „Anthropic (Claude)“ unter *Einstellungen → Verbindungen*,
  Basis-Adresse `https://api.anthropic.com/v1` (ein fehlendes `/v1` wird ergänzt), API-Schlüssel Pflicht.
  - Messages-API mit Streaming, Werkzeugen, Bildern (base64), Stop-Sequenzen und Nutzungszahlen. Modellliste samt Eingabe-Limit
    (`max_input_tokens`) kommt von Anthropic und füttert die Kontextanzeige.
  - **Denken:** „Adaptiv + effort“ (Standard) oder festes Token-Budget für ältere Modelle. Denk-Blöcke samt Signatur werden in
    Werkzeug-Abläufen zurückgegeben, aber nur beim selben Modell.
  - **Sampling:** Standard „Dem Server überlassen“; sonst nur Temperatur (0 bis 1), nie Top-P. Mit Denken entfallen Temperatur und Top-K.
  - **Prompt-Caching** (abschaltbar) auf System-Prompt, Werkzeugen und letztem Verlauf.
  - Lückenhafte Werkzeug-Verläufe (fehlende oder überzählige Ergebnisse, Verlauf endet mit Antwort) werden vor dem Senden repariert.
  - Eigene Diagnose („Verbindung genau prüfen“) mit Testanfrage von höchstens 16 Token; Fehlertexte für 401, 429, 529, fehlendes Guthaben.
  - Oberfläche auf Deutsch, Englisch und Französisch. Datenschutz-Hinweis am Schlüsselfeld.

## Geänderte Dateien
`renderer/js/llm.js`, `settings.js`, `app.js`, `subagents.js`, `i18n-lex-hints.js` (jeweils in `renderer/`, `llm-box/renderer/` und
der Android-Webapp), neue Tests `tools-android/test-anthropic-llm.js` und `test-anthropic-ui.js`, Versionsnummern, Dokumentation.
Kein Java-, `main.js`- oder `native-main.js`-Code geändert: beide Netzwerkwege reichen Kopfzeilen unverändert durch.

## Geprüft und nicht geprüft
- **Geprüft:** simulierte Claude-Streams (Denken, Text, Werkzeug, Nutzung, Fehler), Nachrichten-Umwandlung samt Reparatur, Modellwechsel,
  Budget-Modus; Oberfläche in jsdom (Voreinstellung, Felder, Test, Diagnose, Typwechsel, Chat über die Android-Brücke); alle bisherigen Prüfläufe.
- **Nicht geprüft:** ein echter Aufruf gegen `api.anthropic.com` (kein Schlüssel), das Verhalten einzelner Modelle bei Parametern,
  der Bau von EXE und APK. Nach dem Bauen mit „Verbindung genau prüfen“ gegen das gewünschte Modell testen.

---

# Update: Version 1.0.71

Zwei Korrekturen am Wunsch des Nutzers (Zwischenstand, `package.json` trug noch 1.0.70).

## Behoben
- **Modellauswahl oben zeigte nur ein Modell** (vermutlich das geladene). Ursache: Die App fragte bei Strata nur `/v1/models` ab, das nur das geladene Modell nennt. Jetzt liest sie zusätzlich die installierten Modelle aus dem Host der Strata-App (`/api/native`, Feld `installed`) und zeigt sie als „(installiert, nicht geladen)“. Wählt man so ein Modell, fragt die App nach, entlädt das aktuelle Modell und lädt das gewählte über die Strata-App. Die Zusatzabfrage läuft nur bei lokalen/privaten Adressen oder Verbindungen mit „Strata“ im Namen, nie bei Cloud-Diensten.

## Neu
- **Klick auf eine Datei im Workspace-Panel** öffnet sie jetzt im Standardprogramm, statt sie an die Nachricht zu hängen. Einstellbar unter Einstellungen → Workspace & Dateien („Klick auf eine Datei im Workspace“): öffnen (Standard), anhängen, jedes Mal nachfragen, im Ordner zeigen (Explorer). Das Plus-Symbol in der Zeile hängt weiterhin immer an. Ausführbare Dateitypen (`.exe`, `.bat`, `.ps1`, `.js` u. a.) fragen vor dem Öffnen nach.

## Geänderte Dateien
`renderer/js/llm.js` (Modellliste), `renderer/js/app.js` (Auswahlfeld, Laden, Datei-Klick), `renderer/js/server.js` (Laden über die Strata-App), `renderer/js/settings.js`, `main.js` und `preload.js` (Schnittstelle „im Ordner zeigen“), `renderer/js/i18n-lex-settings.js`.

## Geprüft und nicht geprüft
Geprüft: Syntax aller geänderten Dateien; die Modellabfrage mit einem simulierten Strata-Server (geladenes Modell plus zwei installierte, Cloud-Verbindung bleibt unberührt). Nicht geprüft: die echte Strata-App (Aufbau von `/api/native` nur aus dem bestehenden Code abgeleitet), die Fenster-Oberfläche unter Windows.

---

# Update: Version 1.0.72

Zwischenstand (`package.json` trug noch 1.0.70).

## Neu: Live-Ansicht
Chats lassen sich geräteübergreifend in Echtzeit anzeigen, Wort für Wort, ähnlich wie bei Open WebUI.
- **Quelle (nur Windows):** Einstellungen → Live-Ansicht → „Live-Quelle anbieten“. Adresse mit geheimem Schlüssel und QR-Code erscheinen. Standard: aus. Der Dienst läuft im Hauptprozess (HTTP mit Server-Sent-Events), Zugriff nur mit Schlüssel.
- **Empfänger (Windows und Android):** Adresse einfügen (Android: QR-Code scannen), „Verbinden“. In der Seitenleiste erscheint der Kasten „Live“ mit den Chats der Quelle; ein Klick zeigt den Chat schreibgeschützt, die Antwort läuft mit. „Aktiven Chat automatisch anzeigen“ folgt der Quelle. Das Banner über dem Eingabefeld führt mit „Eigener Chat“ zurück. Die Chats des Empfängers werden dabei nie verändert oder gespeichert.
- Neue Datei `docs/LIVE-ANSICHT.md` (Protokoll).

## Geänderte Dateien
`renderer/js/live.js` (neu), `main.js` (Live-Dienst), `preload.js` (`api.live`), `renderer/js/app.js` (Schutz gegen Speichern/Senden in der Live-Ansicht, Einbindung), `renderer/js/settings.js` (Reiter), `renderer/js/transfer.js` (QR-Scan erkennt Live-Adressen), `renderer/index.html`, `renderer/styles.css`, `docs/LIVE-ANSICHT.md`, Übersetzungen.

## Geprüft und nicht geprüft
Geprüft: Hub-Code und Empfänger gemeinsam in einer Simulation über echtes HTTP (Verbinden, Streaming, Chat-Wechsel, falscher Schlüssel, Trennen). Nicht geprüft: Fenster-Oberfläche unter Windows, Android-App (der Android-Quelltext lag nicht vor).

---

# Update: Version 1.0.73

Neu gedacht: Funktionsumfang im Stil von Open WebUI, alles einzeln ein- und ausschaltbar.

## Neu
- **Funktionen & Ansicht** (Einstellungen): jede Funktion und jedes Bedienelement einzeln schaltbar (obere Leiste, Eingabefeld, Seitenleisten, Erweiterungen), dazu die Profile „Schlicht“, „Standard“, „Alles“.
- **Einstellungen neu gegliedert** in der Reihenfolge der Einrichtung: Einrichten, Arbeiten, Module, Geräte und Daten, Verwaltung.
- **Prompt-Bibliothek** mit „/“-Befehlen, **Assistenten** (Rolle, Modell, Temperatur), **Gedächtnis** (`/merke`), **Wissenssammlungen** (lokale BM25-Suche), **Websuche** (SearXNG, `web_search`/`fetch_url`), **Vorlesen**, **Chats ordnen** (anheften, archivieren, Tags).
- **Live-Ansicht erweitert:** Long-Polling als Ersatzweg, wenn ein Gerät keine Datenströme durchlässt; **Fernsteuerung** (Nachrichten senden, stoppen, neuer Chat), auf der Quelle standardmäßig aus.

## Geändert
- Neue Dateien: `renderer/js/modules.js`, `renderer/js/owui.js`. Neue Einstellungs-Schlüssel: `live`, `modules`, `prompts`, `personas`, `memory`, `web`, `tts`, `org`, `workspace.fileClick`.
- Versionsnummer in `package.json` auf 1.0.73 gesetzt (vorher 1.0.70).

## Grenzen
- Ordnung (anheften, archivieren, Tags) und Gedächtnis gelten pro Gerät.
- Wissenssuche ist eine Stichwortsuche, keine Bedeutungssuche.
- Mehrmodell-Chat, Sprachdiktat, Bildgenerierung über die Oberfläche, Kanäle, Notizen und Mehrbenutzer-Verwaltung aus Open WebUI sind nicht enthalten.

## Geänderte Dateien
`renderer/js/modules.js`, `renderer/js/owui.js` (neu), `renderer/js/live.js`, `main.js`, `preload.js`, `renderer/js/app.js` (Einbindung, neue Chatliste), `renderer/js/settings.js` (Gliederung, Vorgaben), `renderer/index.html`, `renderer/styles.css`, `docs/HANDBUCH.md`, `docs/LIVE-ANSICHT.md`, Übersetzungen, `package.json`.

## Geprüft und nicht geprüft
Geprüft: die echte Oberfläche in einer Testumgebung mit simuliertem Backend (Start ohne Fehler, Module, Prompts, Gedächtnis, Assistent, Wissenssuche, Websuche-Werkzeug im kompletten Chat-Durchlauf, Chats ordnen, alle Einstellungsseiten); Live-Dienst mit Long-Polling und Fernsteuerung gegen echtes HTTP. Nicht geprüft: echtes Electron-Fenster (Aussehen), Android.

---

# Update: Version 1.0.74

## Neu: LLM Box Hub (Ordner `hub/`)
- **Server ohne Oberfläche für Linux und Windows** (Node.js 18+, keine Pakete): speichert die Chats, ruft Modelle auf (Strata lokal oder Cloud mit Schlüsseln, die nur auf dem Hub liegen) und verteilt alles in Echtzeit an Windows und Android. Die Antwort läuft auf dem Hub weiter, auch wenn Gerät oder App zu sind.
- Gleiches Protokoll wie die Live-Ansicht, dazu `/models`, `/delete`, `/rename`. Die Apps zeigen den Kasten **Hub** mit Modellauswahl, Umbenennen, Löschen und „+ Neuer Chat auf …“.
- Start: `node hub/hub.js` (`npm run hub`); Verbindungen per `--add-connection`, Standard per `--set-default`, Adresse per `--show`. systemd-Datei, Start-Skripte, Anleitung in `hub/README.md` und unten in dieser Datei.
- Absicherung: Schlüssel, Sperre nach 20 Fehlversuchen, Konfiguration nur für den Besitzer lesbar.

## Grenzen
- Hub-Chats sind reine Chats (Text, Denkmodus). Werkzeuge, Websuche, Wissenssuche und Assistenten bleiben in der App auf dem Gerät.
- Keine automatische Kürzung langer Verläufe auf dem Hub. Kein TLS (hinter WireGuard/Tailscale oder einem Reverse-Proxy betreiben).

## Geänderte Dateien
`hub/hub.js`, `hub/README.md`, `hub/start-hub.sh`, `hub/start-hub.bat`, `hub/llm-box-hub.service` (alle neu), `renderer/js/live.js` (Hub-Modus), `renderer/styles.css`, `package.json` (Skript `hub`), `.gitignore`, `docs/HANDBUCH.md`, `docs/LIVE-ANSICHT.md`.

## Geprüft und nicht geprüft
Geprüft: Hub als echter Prozess gegen einen simulierten Modell-Server (Zugriffsschlüssel, Streaming, Stopp, 409 bei paralleler Nachricht, Neustart, Long-Polling, Umbenennen, Löschen); die echte Oberfläche gegen den echten Hub. Nicht geprüft: echte Modelle (Strata, Cloud), Android, TLS.

---

# Update: Version 1.0.75

## Neu
- **Rechtschreibprüfung auf Französisch.** Einstellungen → Darstellung → „Sprachen der Rechtschreibprüfung“ kennt jetzt Französisch, Französisch und Englisch, Deutsch und Französisch sowie Deutsch, Englisch und Französisch. Bei Mehrfachwahl gilt ein Wort nur als falsch, wenn es in keiner der gewählten Sprachen vorkommt. Wählst du beim ersten Start Französisch (oder Englisch) als Sprache, stellt die App die Prüfung passend ein. Die Wörterbücher lädt Windows beim ersten Mal selbst (Internet nötig). Auf Android prüft die Tastatur des Geräts.
- Anleitung zu Hub und Live-Ansicht am Ende dieser Datei.

## Geänderte Dateien
`main.js`, `renderer/js/settings.js`, `renderer/js/i18n-lex-settings.js`, `docs/HANDBUCH.md`.

## Geprüft und nicht geprüft
Geprüft: Auswahl der Wörterbücher im Hauptprozess (mit simuliertem Chromium), Einstellungsseite, Sprachdialog beim ersten Start. Nicht geprüft: echte Wörterbücher unter Windows.

---

# Update: Version 1.0.76

## Lizenz
- **MIT-Lizenz** hinzugefügt (`LICENSE`, © 2026 Reuschler-IT). Passt zum Eintrag `license` in `package.json`.
- **`THIRD-PARTY-NOTICES.md`**: alle enthaltenen Open-Source-Bausteine (marked, DOMPurify, highlight.js, qrcode-generator, fast-xml-parser, JSZip, pdf.js, Electron, electron-builder; Android: jsQR) mit Version, Lizenz, Urheber, Projektadresse und Lizenztexten. Beide Dateien kommen jetzt auch in die gebaute Programmdatei.
- **README.md**: neue Abschnitte „Lizenz“ und „Verwendete Projekte und Bezug zu anderen Repositories“ (u. a. Strata, llama.cpp, Ollama, SearXNG, Open WebUI als Vorbild ohne übernommenen Quelltext).
- In der App steht statt „Alle Rechte vorbehalten“ jetzt „Veröffentlicht unter der MIT-Lizenz“ (Seitenleiste und Über-Reiter), dazu ein Hinweis auf die Drittanbieter-Datei.

## Hinweis für das Git-Repository
`LICENSE` und `THIRD-PARTY-NOTICES.md` liegen im Ordner `llm-box/`. Liegt der Repository-Stamm eine Ebene darüber, `LICENSE` zusätzlich dorthin kopieren und die beiden neuen README-Abschnitte übernehmen.

## Geänderte Dateien
`LICENSE`, `THIRD-PARTY-NOTICES.md` (neu), `README.md`, `hub/README.md`, `package.json` (Dateiliste der Programmdatei), `renderer/index.html`, `renderer/js/settings.js`, `renderer/js/i18n-lex-settings.js`, `docs/HANDBUCH.md`.

---

# Update: Version 1.0.77

## Websuche ohne eigenen Server
- Die Websuche läuft jetzt **direkt von dem Rechner, auf dem die App läuft** (über den Hauptprozess). Ein SearXNG-Server ist nicht mehr nötig.
- **Suchanbieter** (Einstellungen → Websuche & Sprache): DuckDuckGo (Standard, ohne Konto), Brave Search (API-Schlüssel), Wikipedia, SearXNG (jetzt optional). Fällt DuckDuckGo aus oder blockiert es, antwortet ersatzweise Wikipedia, mit Hinweis an die KI.
- „Verbindung prüfen“ testet den gewählten Anbieter; klarere Fehlermeldungen (z. B. SearXNG ohne Port). Bestehende Einstellungen mit SearXNG-Adresse werden als Anbieter „SearXNG“ übernommen.
- Das Modul „Websuche“ bleibt standardmäßig aus, weil Suchtexte den Rechner verlassen.

## Grenzen
- DuckDuckGo hat keine offizielle Schnittstelle für Programme. Die App wertet die Ergebnisseite aus; ändert sich deren Aufbau, muss der Auswerter angepasst werden.
- Hub-Chats haben noch keine Werkzeuge, also auch keine Websuche.

## Geänderte Dateien
`renderer/js/owui.js`, `renderer/js/modules.js`, `renderer/js/i18n-lex-settings.js`, `docs/HANDBUCH.md`, `THIRD-PARTY-NOTICES.md`, `README.md`.

## Geprüft und nicht geprüft
Geprüft mit nachgebauten Antworten (DuckDuckGo-Seite, Brave, Wikipedia, Ausfall, Blockade). Nicht geprüft: gegen die echten Dienste.

---

# Update: Version 1.0.78

## Leistungsfähigere Suchdienste für die Websuche
- Neue Anbieter: **Tavily** (für KI gebaut, längere Textstellen), **Serper** (Google-Ergebnisse samt Direktantwort), **Exa** (semantische Suche). **Brave Search** bleibt.
- Je Anbieter ein eigenes Schlüsselfeld mit Link zur Anmeldung. Ein früher eingetragener Brave-Schlüssel wird übernommen.
- Klare Fehlermeldungen je Anbieter (Schlüssel abgelehnt, Kontingent aufgebraucht, Anfragelimit). Bei Anbietern mit Schlüssel wechselt die App bei Fehlern nicht heimlich zu einem anderen Anbieter (Datenschutz). Nur DuckDuckGo fällt auf Wikipedia zurück.
- Treffer von Tavily und Exa sind bis 800 Zeichen lang, die übrigen bis 300.

## Geänderte Dateien
`renderer/js/owui.js`, `renderer/js/i18n-lex-settings.js`, `docs/HANDBUCH.md`, `THIRD-PARTY-NOTICES.md`, `README.md`.

## Geprüft und nicht geprüft
Die Schnittstellen von Tavily, Serper und Brave sind gegen deren Dokumentation gebaut, die von Exa nach Kenntnisstand. Alle wurden mit nachgebauten Antworten getestet, nicht gegen die echten Dienste.

---

# Update: Version 1.0.79

## Behoben
- **Suchanbieter ließ sich nicht umstellen** (Einstellungen → Websuche & Sprache): Das Auswahlfeld sprang auf den vorigen Anbieter zurück (seit 1.0.77). Ursache: Die Einstellungen der Websuche wurden bei jedem Zugriff durch eine Kopie ersetzt; griff im Hintergrund etwas darauf zu, schrieb die Auswahl in ein veraltetes Objekt. Die Einstellungen bleiben jetzt dasselbe Objekt.
- Dasselbe Muster steckte in den **Live-Einstellungen** („Fernsteuerung erlauben“, „Live-Quelle anbieten“) und bei der Sprechgeschwindigkeit. Ebenfalls behoben.

## Geänderte Dateien
`renderer/js/live.js` (Hilfsfunktion `ensureObj`), `renderer/js/owui.js`.

## Geprüft und nicht geprüft
Geprüft: Fehler zuerst in der Testumgebung nachgestellt, dann behoben; Test mit echtem Auswahlwechsel bei Hintergrundzugriffen. Nicht geprüft: echtes Windows-Fenster.

---

# Update: Version 1.0.80

## Neu: Autonomer Modus
Die KI arbeitet vollständig selbstständig, auch über Nacht. Einschalten über den Knopf **„Autonom“** im Eingabefeld (pro Chat) oder unter **Einstellungen → Autonomer Modus**; Aufgabe beschreiben, senden, laufen lassen. Ausführlich: Handbuch, Abschnitt „Autonomer Modus“.

- **Keine Rückfragen, keine Freigaben:** `ask_user` entfällt, Datei-Werkzeuge und Befehle laufen ohne Nachfrage. Dazu ein Sicherheitshinweis in der Leiste über dem Eingabefeld, der **nicht bestätigt werden muss**.
- **Kontext leert sich selbst:** Die KI schreibt bei ca. 70 % Füllstand eine Übergabe, die ohne Klick übernommen wird; sonst schreibt die App sie ab 85 % selbst. Ein Fehler „Kontext zu groß“ löst dasselbe aus.
- **Weitermachen:** Das Schrittlimit pro Lauf hält nicht mehr an; bei reinem Text ohne Werkzeug fordert die App bis zu dreimal zum Weitermachen auf.
- **Ende:** `finish_task` der KI, „Stopp“/„Aus“, Höchstdauer (8 h), Höchstzahl Werkzeugaufrufe (3000) oder Kontext-Leerungen (40), erkannte Schleife, wiederholte Fehler. Ergebnis über dem Eingabefeld, dazu eine Windows-Meldung.
- **Fehler:** Wiederholung mit Wartezeit (20 s … 15 min).
- **Rechner wach halten** während eines Laufs (Windows).
- **Schutz:** gefährliche Befehle werden blockiert (rm -rf /, Laufwerke, Herunterfahren, Registry/Dienste/Firewall, `git push`, Download-und-Ausführen), Installationen sind aus, solange sie nicht erlaubt werden. Kein vollständiger Schutz.
- Optional führt die KI `AUTONOM-LOG.md` im Workspace als Gedächtnis über das Leeren des Kontexts hinweg.
- **Grenzen einstellbar:** Standardwerte in den Einstellungen (Höchstdauer, Werkzeugaufrufe, Kontext-Leerungen, Fehler-Wiederholungen, Zwangs-Leeren), leer oder 0 = keine Grenze. Zusätzlich pro Chat über den Knopf „Grenzen“ in der Leiste über dem Eingabefeld, auch während eines Laufs (z. B. verlängern). Geprüft wird vor jedem Schritt.
- Modul „Autonomer Modus“ unter Funktionen & Ansicht abschaltbar.

## Grenzen
- Der Lauf setzt sich nach einem Neustart der App nicht selbst fort („Jetzt weitermachen“). Rechner und App müssen an bleiben.
- Gilt für Chats mit Werkzeugen in der App, nicht für Hub-Chats.

## Geänderte Dateien
`renderer/js/auto.js` (neu), `renderer/js/app.js` (Einbindung in Werkzeuge, Systemprompt, Freigaben, Chat-Schleife), `renderer/js/settings.js`, `renderer/js/modules.js`, `main.js` und `preload.js` (Rechner wach halten), `renderer/index.html`, `renderer/styles.css`, `renderer/js/i18n-lex-settings.js`, `docs/HANDBUCH.md`.

## Geprüft und nicht geprüft
Geprüft mit einem simulierten Modell: kompletter Lauf (ohne Freigabe-Karte, gefährlicher Befehl blockiert, Schrittlimit übergangen, Kontext selbst geleert, Ende per `finish_task`), Fehlerwiederholung, „steckt fest“, Schleifenerkennung, Stopp, abgelehnte Installation, Grenzen pro Chat. Nicht geprüft: ein echter Lauf über Nacht mit einem echten Modell.

---

# Anleitung: LLM Box Hub und Live-Ansicht (seit Version 1.0.72/1.0.74)

## Wozu?
Der **Hub** ist ein kleines Programm ohne Oberfläche, das auf einem Linux- oder Windows-Rechner läuft (z. B. neben Strata). Er speichert die Chats, ruft das Modell auf (Strata lokal oder Cloud) und zeigt jede Änderung in Echtzeit in der Windows- und der Android-App. Die Antwort läuft weiter, auch wenn PC oder Handy aus sind. API-Schlüssel für Cloud-Modelle liegen nur auf dem Hub.

## 1. Hub installieren (einmalig)
1. Node.js 18 oder neuer auf dem Server installieren (Linux: Paketverwaltung oder nodejs.org; Windows: Installer von nodejs.org).
2. Den Ordner `hub/` zusammen mit `renderer/js/llm.js` auf den Server kopieren. Die Lage `hub/` neben `renderer/` beibehalten, oder `llm.js` direkt neben `hub.js` legen.
3. Starten:
   - Linux: `./start-hub.sh` (oder `node hub/hub.js`)
   - Windows: `start-hub.bat`
   Beim ersten Start legt der Hub seine Konfiguration an (`~/.llm-box-hub/config.json`, Windows: `%USERPROFILE%\.llm-box-hub`) und zeigt die **Adresse mit Schlüssel** an.

## 2. Verbindungen eintragen
```
# lokaler Server, z. B. Strata (Standard ist schon eingetragen: http://localhost:8080/v1)
node hub/hub.js --add-connection Strata openai http://localhost:8080/v1 DEIN_STRATA_KEY

# Cloud
node hub/hub.js --add-connection Claude anthropic https://api.anthropic.com/v1 sk-ant-...
node hub/hub.js --add-connection OpenAI openai https://api.openai.com/v1 sk-...

# Standard-Verbindung und Modell
node hub/hub.js --set-default strata MODELLNAME

# Adresse mit Schlüssel erneut anzeigen
node hub/hub.js --show
```
Nach Änderungen an `config.json` den Hub neu starten.

## 3. Dauerhaft im Hintergrund
- **Linux:** `hub/llm-box-hub.service` nach `/etc/systemd/system/` kopieren (Pfade und Benutzer anpassen), dann `systemctl daemon-reload && systemctl enable --now llm-box-hub`. Die Adresse steht im Log: `journalctl -u llm-box-hub`.
- **Windows:** `start-hub.bat` über die Aufgabenplanung („Beim Systemstart“) oder mit NSSM als Dienst starten.

## 4. In der App verbinden (Windows und Android)
1. **Einstellungen → Live-Ansicht → Adresse der Quelle:** die Adresse aus Schritt 1 oder `--show` einfügen (Android: „QR-Code scannen“), **Verbinden**. Auf dem Server-PC mit Windows-App zeigt „Live-Quelle anbieten“ ebenfalls einen QR-Code.
2. In der Seitenleiste erscheint der Kasten **Hub** mit Verbindungs- und Modellauswahl und der Chatliste.
3. **„+ Neuer Chat auf …“** beginnt einen Chat auf dem Hub. Ein Klick auf einen Chat öffnet ihn; die Antwort läuft Wort für Wort mit. **Stopp** bricht ab, Stift und Papierkorb am Chat benennen um bzw. löschen.
4. Optional: „Beim Start automatisch verbinden“ und „Beim Verbinden gleich den aktiven Chat öffnen“ (praktisch für das Handy).

## 5. Alternative ohne Server: Live-Quelle in der Windows-App
**Einstellungen → Live-Ansicht → „Live-Quelle anbieten“**: Dieser PC bietet seine eigenen Chats im WLAN an, ein zweites Gerät zeigt sie in Echtzeit. Mit **„Fernsteuerung erlauben“** (Standard aus) darf das zweite Gerät auch Nachrichten senden, stoppen und neue Chats beginnen. Achtung: Die KI arbeitet dann mit deinen Workspace-Rechten. Hier endet die Antwort, sobald die App auf dem PC geschlossen wird.

## Sicherheit
- Jede Anfrage braucht den Schlüssel aus der Adresse. Nach 20 Fehlversuchen sperrt der Hub die Adresse 10 Minuten. `config.json` enthält API-Schlüssel im Klartext und ist unter Linux nur für den Besitzer lesbar.
- Der Hub spricht **HTTP ohne Verschlüsselung**. Im eigenen WLAN/LAN ist das üblich. Aus dem Internet nur hinter WireGuard/Tailscale oder einem Reverse-Proxy mit TLS (z. B. Caddy, nginx) erreichbar machen. Wer den Schlüssel hat, kann Chats lesen und über deine Cloud-Schlüssel Anfragen stellen (Kosten!).
- Den Schlüssel erneuern: `config.json` → `token` ändern, Hub neu starten, Adresse in den Apps neu eintragen.

## Grenzen
- Hub-Chats sind reine Chats (Text, Denkmodus). Datei-Werkzeuge, Websuche, Wissenssuche und Assistenten laufen weiter in lokalen Chats in der App.
- Keine automatische Kürzung langer Verläufe auf dem Hub: Ist der Kontext voll, meldet das Modell einen Fehler, dann einen neuen Chat beginnen.
- Hub-Chats und lokale Chats der App sind getrennt und werden nicht abgeglichen.
- Die Chats der Strata-Weboberfläche lassen sich nicht live spiegeln (Import bleibt möglich).

Ausführlich: `hub/README.md`, `docs/LIVE-ANSICHT.md`, `docs/HANDBUCH.md`.

# Update: Version 1.0.81

## Eingabeleiste
- **Alle Knöpfe in einer Reihe:** Anhängen, Ordner, Denken, Assistent, Wissen, Dateizugriff, Freigabe und Autonom sind gleich große Symbolknöpfe (38 × 34 px), gleichmäßig über die Zeile verteilt; Senden/Pause bleiben rechts. Beschriftung und Zustand (z. B. „Denken: Auto“, „Freigabe: Ohne Nachfrage“) erscheinen sofort beim Darüberfahren als Tooltip. Ein Klick öffnet wie bisher Menü bzw. schaltet um. Aktive Knöpfe bleiben farbig, Warnungen (Freigabe ohne Nachfrage, Autonom an) gelb.
- **Autonom-Leiste außerhalb des Eingabefelds:** Sie sitzt jetzt als schmale, einzeilige Leiste oben im Chat (über den Nachrichten). Der Sicherheitshinweis ist auf eine Zeile gekürzt (voller Text im Tooltip), das Abschluss-Ergebnis hat eine begrenzte Höhe mit eigenem Scrollen.

## Autonomer Modus: macht zuverlässiger weiter
- **Abschluss-Prüfung:** Der erste Aufruf von `finish_task` beendet den Lauf nicht. Die KI bekommt die Aufforderung, Anforderungen und Test ihres Ergebnisses selbst zu prüfen (Befehl ausführen, Ausgabe lesen, Testdaten/Simulation) und `finish_task` danach erneut aufzurufen. Neuer Schalter unter **Einstellungen → Autonomer Modus → „Abschluss einmal prüfen lassen“** (Standard: an). Die Prüfung gilt pro Lauf einmal und beginnt nach einer eigenen Nachricht von dir wieder von vorn.
- **Systemprompt:** Die KI wird ausdrücklich darauf hingewiesen, dass sie Befehle (auch PowerShell) selbst ausführen kann, ihr Ergebnis selbst testen soll und den Lauf nicht mit „bitte führe das selbst aus“ beenden darf.
- **Fehler behoben (Chat-Schleife):** Die Schleife brach bei jedem `finish_task`-Aufruf sofort ab, auch wenn der Lauf gar nicht beendet war. Sie bricht jetzt nur ab, wenn der Lauf wirklich beendet wird.
- **Antwort auf `finish_task`:** Der Hinweis „Antworte noch mit einem kurzen Schlusswort“ entfällt, weil nach dem Abschluss keine weitere Antwort mehr kommt.
- **Hinweis „Die KI hat nach dem Werkzeug-Ergebnis nicht weitergearbeitet“** erscheint nach `finish_task` nicht mehr; er war dort irreführend.
- Hilfetexte in den Einstellungen und im Handbuch nennen die neue Position der Leiste („oben im Chat“).
- **Dialog „Grenzen“:** Das Fenster ist breiter (640 px) und zeigt die vier Felder in zwei Spalten komplett an, ohne Scrollbalken. Vorher war es 460 px breit, das Formular verlangte 560 px, der Inhalt lief seitlich über.

## Sparmodus beim Antworten
Die Punkte im „Gedankengang“, der blinkende Cursor, die Lebenszeichen-Punkte (Chatliste, Autonom-Leiste, wartende Programme) und der Spinner der Unteragenten laufen auch im Sparmodus weiter. Alle anderen Animationen und die Unschärfe-Effekte bleiben während der Antwort aus.

## Grenzen
- Die Abschluss-Prüfung hilft nur, wenn die KI danach wirklich testet. Lässt sich etwas auf dem Rechner nicht prüfen (z. B. ein Programm, auf das sie keinen Zugriff hat), steht das in ihrer Zusammenfassung.
- Neue Texte (Schalter „Abschluss einmal prüfen lassen“) sind noch nicht in den Übersetzungslisten, in anderen Sprachen erscheinen sie deutsch.

## Geänderte Dateien
`renderer/js/auto.js` (Abschluss-Prüfung, Systemprompt, Leisten-Position, Dialog „Grenzen“, Einstellungen, Texte), `renderer/js/app.js` (Chat-Schleife bei `finish_task`, Hinweis „nicht weitergearbeitet“, Tooltips der Eingabeleiste), `renderer/styles.css` (Eingabeleiste, Autonom-Leiste, Dialog „Grenzen“, Ausnahmen im Sparmodus), `docs/HANDBUCH.md`, `package.json` (Version), `UPDATE.md`.

# Update: Version 1.0.82

Vorgängerversion: 1.0.81

## Chatliste
- **Feste Reihenfolge:** Die Chats links werden nach **Erstellung** sortiert (neuester oben), nicht mehr nach letzter Aktivität. Laufen zwei Chats gleichzeitig, springen sie nicht mehr nach oben und unten. Auch die Gruppen („Heute“, „Gestern“ …) richten sich nach dem Erstellungsdatum. Angeheftete Chats stehen weiterhin zuerst. Chats ohne Erstellungsdatum (z. B. Importe) fallen auf das Datum der letzten Änderung zurück.

## Einstellungen pro Chat
- **Denken** (Denkaufwand) und **Dateizugriff** unter dem Eingabefeld gelten jetzt nur für den einzelnen Chat (`chat.thinking`, `chat.tools`). Vorher änderten sie die globale Einstellung und wirkten auf alle Chats. Assistent, Wissen, Freigabe und Autonom waren schon pro Chat.
- Ein neuer Chat startet mit dem Standard aus den Einstellungen. Der Standard für den Dateizugriff steht weiter unter Einstellungen → Workspace & Dateien, der Workspace-Ordner selbst bleibt global.
- Beim Wechsel zwischen Chats werden die Knöpfe „Denken“ und „Dateizugriff“ neu gesetzt.
- Anfragen an die KI (Chat, Übergabe, Autonom-Prüfung, Unteragenten) und das Anbieten der Werkzeuge verwenden jeweils den Wert **des eigenen Chats**, auch wenn im Vordergrund ein anderer Chat offen ist.

## Websuche: SearXNG als Hintergrunddienst
- Neu unter **Einstellungen → Websuche & Sprache** (Anbieter „SearXNG“): Schalter **„SearXNG mit der App starten“**. Die App startet SearXNG beim Programmstart im Hintergrund, stellt die Websuche auf `http://127.0.0.1:<Port>` und beendet den Dienst beim Schließen (abschaltbar über „Mit der App beenden“).
- **SearXNG wird nicht mitgeliefert.** Es ist eine eigene Python-Anwendung (AGPL-3.0) und läuft als getrennter Dienst. Zwei Arten:
  - **Docker (empfohlen):** Container `llm-box-searxng` aus dem Image `searxng/searxng`, nur auf `127.0.0.1` erreichbar. Die App legt `settings.yml` im Datenordner (`searxng/`) an, mit zufälligem Schlüssel, ohne Limiter und mit aktiviertem JSON-Format. Beim ersten Start lädt Docker das Image (einige Minuten). Docker (Desktop) muss installiert sein und laufen.
  - **Eigener Startbefehl:** für eine vorhandene SearXNG-Installation. Der Befehl läuft als Kindprozess der App, der Port steht in `SEARXNG_PORT`.
- Knöpfe **Starten**, **Stoppen**, **Status prüfen** und eine Statuszeile (Docker, Container, JSON-Antwort). Ein anderer Port legt den Container neu an.
- Neu im Hauptprozess (`main.js`) und in `preload.js`: `searx:status`, `searx:start`, `searx:stop`. Neu in `owui.js`: `owSearxStart()`, `owSearxAutostart()`. Neue Einstellung `web.searx` (`auto`, `mode`, `port`, `command`, `stopOnQuit`).
- Englische und französische Texte dazu: `i18n-lex-v82c.js`.

## Gesamtverbrauch in der Seitenleiste
- Neuer Block **„Gesamtverbrauch“** unten links, direkt über „Reuschler-IT“ (`js/usage.js`). Er zeigt die Summe über alle Chats: Tokens gesamt (Eingabe/Ausgabe), Ø Tempo (nach Tokens gewichtet), Anzahl Antworten, Rechenzeit, Kosten (Vergleichswert) und Strom (kWh und Stromkosten, wenn der Monitor GPU-Leistung misst). Ein Klick auf die Überschrift klappt den Block ein und aus.
- **Bleibt erhalten, auch wenn Chats gelöscht werden:** Die Summen liegen in der eigenen Datei `usage.json` im Datenordner und wachsen mit jeder fertigen Antwort. Löschen oder „Alle Chats löschen“ ändert sie nicht. Ein Knopf **„Zurücksetzen“** setzt sie auf 0 (mit Rückfrage).
- Beim ersten Start werden die dann vorhandenen Chats einmalig eingerechnet, damit die Zahl nicht bei 0 beginnt. Was vorher schon gelöscht war, fehlt.
- Kosten und Stromkosten werden beim Erfassen mit den damals eingestellten Preisen berechnet. Spätere Preisänderungen verändern die bisherige Summe nicht.
- Die Zeile **„Strom“** wird immer angezeigt, auch wenn noch nichts gemessen wurde („–“, mit Hinweis im Tooltip).
- Nicht erfasst: Hintergrund-Aufrufe ohne Chat-Antwort (Unteragenten, Übergabe-Text, Verbindungstest).
- Englische und französische Texte: `i18n-lex-v82c.js`.

## Dokumentation
- **Screenshots erneuert**, alle im hellen Design und in der aktuellen Oberfläche (`docs/screenshots/`): `01-chat`, `06-hell`, `02-live-powershell`, `03-freigabe`, `04-unteragenten`, `05-monitor`, `07-rueckfrage`. Sie zeigen Beispieldaten (Beispielprojekt, Test-Modellserver), keine echten Chats. Aufgenommen unter Linux. Dadurch zeigt `02-live-powershell` eine Shell-Ausgabe statt PowerShell (Dateiname bleibt, damit Verweise gültig bleiben).
- `09-desktop-app-hell.png` ist unverändert (Stand 1.0.36), weil dafür eine Strata-Desktop-App nötig ist. Die dunklen Bilder `06-dunkel.png` und `09-desktop-app-dunkel.png` wurden entfernt.
- `README.md`: neuer Abschnitt „Screenshots“ mit allen Bildern.
- Kleine Korrektur: Die Freigabe-Karte für Befehle nennt unter Linux „sh“ statt „cmd“.

## Strata-Server per IP-Adresse erkennen
- Neu unter **Einstellungen → Verbindungen**: Knopf **„Server per IP-Adresse erkennen …“** (`js/discover.js`, `main.js` → `discover:scan`). Eingabe: IP-Adresse oder Rechnername, optional weitere Ports und ein API-Schlüssel.
- Die App prüft auf dem Rechner eine Liste üblicher Ports (8080, 8000, 8001, 8081, 8888, 1234, 11434, 5000, 3000, 9000, 7860, 47831 und 18500–18510) plus die Ports, die du angibst und die die Strata-App selbst als Instanz-Port meldet. Es werden nur lesende Anfragen (GET) gesendet. Erkannt werden: **Strata-App** (`/api/native`), **Strata-Modellserver** (`/metrics`), **OpenAI-kompatible Schnittstelle** (`/v1/models`) und **Ollama** (`/api/tags`).
- Pro Treffer zeigt der Dialog Instanzen, installierte Modelle, Modell, Kontext, parallele Plätze und GPU. Der empfohlene Treffer (Strata-App mit Chat-Schnittstelle) ist vorgewählt.
- **Übernehmen** legt die Verbindung „Strata (<IP>)“ an oder aktualisiert eine vorhandene mit derselben Adresse, setzt sie als Server-Verbindung (und optional als aktive Verbindung), trägt die IP als Zielrechner ein und füllt in „Modell starten“ **nur leere Felder** (Modell, Kontext, parallele Plätze, Port). Damit läuft „Modell laden“ über die Strata-App auf dem Server.
- Verlangt der Server einen Schlüssel, meldet der Dialog das; Schlüssel eintragen und erneut suchen.
- Englische und französische Texte: `i18n-lex-v82c.js`.

## Sprachen (Englisch und Französisch)
- Rund 290 bisher fehlende Texte und 40 Muster übersetzt (`i18n-lex-v82.js`, `i18n-lex-v82b.js`, in `index.html` eingebunden): Autonomer Modus, Live-Ansicht, Websuche, Server-Fenster, Verbindungsprüfung, Modul-Beschreibungen, Stromkosten-Tooltips, Menüs.
- Anweisungen an die KI (Autonom-Modus, Übergabe, Abschluss-Prüfung, Werkzeug-Antworten) gehen in der gewählten Sprache an das Modell. Neue Funktion `TLines()` in `i18n.js` übersetzt mehrzeilige Texte zeilenweise (`autoFinishTool()` und `autoSystemDe()` in `auto.js`).
- Prüfwerkzeug: Es liest den Quelltext, sucht deutsche Texte und meldet, was nicht übersetzt wird.

## Linux
- Neue Linux-Fassung: normale Titelleiste des Desktops, natives Wayland (`js/platform.js`, `main.js`, `styles.css`).
- `package.json`: Version 1.0.82, Ziele AppImage, deb, tar.gz (`npm run dist:linux`, `npm run pack:linux`). Neu: `start.sh`, `build-linux.sh`, `llm-box.desktop`, `docs/LINUX.md`.

## Grenzen
- Der Gesamtverbrauch wurde nur beim Start geprüft (Block erscheint, usage.json wird angelegt). Das Zählen echter Antworten und der Import vorhandener Chats sind nicht an echten Daten getestet.
- Die Server-Erkennung wurde nur gegen einen von mir gebauten Test-Server geprüft (Strata-App auf Port 47831, Instanz auf 18500), nicht gegen ein echtes Strata. Die Port-Liste für die Strata-App ist eine Annahme. Findet die Suche deinen Server nicht, den Port unter „Weitere Ports“ eintragen. Ob „Modell laden“ danach auf deinem Server klappt, bitte ausprobieren.
- Der SearXNG-Dienst wurde nicht mit echtem Docker oder SearXNG getestet (in der Prüfumgebung nicht vorhanden). Geprüft sind nur Syntax und der Start der App mit der neuen Oberfläche. Ob der erste Start, der Port-Wechsel und das Beenden mit der App auf deinem Rechner sauber laufen, bitte ausprobieren.
- Meldungen aus `main.js`, die als Werkzeug-Ergebnis an die KI gehen, bleiben deutsch.
- Die Linux-Fassung wurde nur kurz unter einem virtuellen Display gestartet (Oberfläche lädt, keine Renderer-Fehler). Der Bau der Pakete und der Betrieb auf echten Desktops sind nicht geprüft.
- Die Änderungen an Sortierung und Pro-Chat-Einstellungen sind per Syntaxprüfung kontrolliert, aber nicht in der laufenden App getestet.
- Englische und französische Texte sind nicht von Muttersprachlern gegengelesen.
- Ändert ein Android-Build `auto.js` mit exakten Suchtexten, bitte prüfen (`autoSystem()` ist in zwei Funktionen geteilt).

## Geänderte Dateien
`main.js` (Sortierung, Linux-Fenster), `renderer/js/app.js`, `owui.js`, `usage.js`, `discover.js`, `settings.js`, `preload.js`, `i18n-lex-v82c.js`, `auto.js`, `handoff.js`, `subagents.js`, `i18n.js`, `i18n-lex-v82.js`, `i18n-lex-v82b.js`, `platform.js`, `renderer/index.html`, `renderer/styles.css`, `package.json`, `package-lock.json`, `start.sh`, `build-linux.sh`, `llm-box.desktop`, `docs/LINUX.md`, `UPDATE.md`.

# Update: Version 1.0.83

Vorgängerversion: 1.0.82

Anlass: Das Modell (Qwen3.8-Flash-Next, IQ3_S, über Strata) lief in Denkschleifen, lehnte Aufgaben ab und erfand Inhalte. Ursachen laut Auswertung der App-Vorgaben und des Engine-Logs: zu niedrige Temperatur, ein zu enges Antwortlimit, ein Prompt mit widersprüchlichen Sprachvorgaben und eine fehlerhafte Engine-Einstellung (`draft_num_predict`, siehe unten).

## Modellprofil „Kleines / stark quantisiertes Modell“ (IQ3/Q3)
- **Sampling nach der Qwen-Empfehlung für den Denkmodus:** Temperatur 1,0 (vorher 0,3), Top-P 0,95 (vorher 0,9), Top-K 20, **Min-P 0** (vorher 0,05), Wiederholungsstrafe 1,0, **Presence-Penalty 0**. Zu niedrige Temperatur lässt Qwen im Denkmodus in Schleifen kippen.
- **Max. Antwortlänge 32768** (vorher 12288). Das alte Limit war kleiner als Denken plus Antwort und schnitt Antworten ab, die dann wie Erfindungen wirkten. Das neue Limit fängt nur Endlosschleifen ab; Feld leeren = unbegrenzt.
- **Denkaufwand „Niedrig“** (`reasoning_effort: low`) als Standard des Profils; Profil „Standard“ bleibt bei „Auto“. Der Knopf „Profil anwenden“ setzt den Denkaufwand jetzt mit.
- **Einmal-Umstellung für bestehende Installationen (V83):** Es werden nur Werte ersetzt, die noch genau den alten Profilwerten entsprechen. Eigene Eingaben bleiben. „Auto“ beim Denken wird „Niedrig“. Profil „Standard“ wird nicht angefasst. Ein Hinweis erscheint einmalig.

## System-Prompt (Kurzfassung, Deutsch, Englisch, Französisch)
- Die Pflicht „denke auf Deutsch“ ist entfernt. Die Denksprache steuert allein der Schalter „Modell bitten, auf Deutsch zu denken“ (Standard aus); Qwen denkt auf Englisch genauer.
- Neu: „kurz planen, dann handeln“, „nicht im Kreis denken, bei zweimaligem Fehlschlag Ansatz ändern oder nachfragen“, „nichts erfinden, erst lesen, Unwissen offen nennen“.
- Gegen unnötige Ablehnungen: Analyse, Dokumentation und Entwicklung im Workspace sind die vorgesehene Aufgabe; abgelehnt wird nur bei klarem Schaden für andere, mit Begründung. Gefundene Schlüssel und Tokens werden nur dokumentiert.
- Ein unveränderter Kurz-Prompt aus 1.0.82 wird automatisch durch die neue Fassung ersetzt (die alten Texte bleiben als bekannte Standards erkannt). Eigene Prompts bleiben unberührt. Der ausführliche Standard-Prompt (Profil „Standard“) ist unverändert.

## Server & Monitor → Modell starten (Strata)
- **Entwurfs-Verfahren** (`--drafting auto|dflash2|mtp|off`).
- **Entwurfs-Fenster (spec)** (`--set spec=N`): wie viele Tokens der Entwurfsgeber pro Prüfschritt vorschlägt. Das Tuning wählte auf der Testkarte 6; zum Vergleichen ist 4 empfohlen. Der Name `draft_num_predict` (`--draft-num-predict`) existiert in Engine 0.1.67 nicht: Die Engine beendet sich mit „unknown argument“ (Exit-Code 2) und startet nicht.
- **Empfohlene Engine-Werte:** Knopf trägt `STRATA_ROUTE_PRIOR=0`, `STRATA_ROUTE_TAIL_SKIP=0`, `STRATA_KVA=0`, `STRATA_PREFILL_CPU_SHARE=0` und `STRATA_HC_Q8=0` in „Zusätzliche Engine-Einstellungen“ ein (vorhandene Zeilen bleiben). Hinweis: `ROUTE_TAIL_SKIP=0` und `PREFILL_CPU_SHARE=0` schalten laut Engine-Log Tempo-Abkürzungen ab; Tempo vorher und nachher vergleichen.

## Übersetzungen
- Neue Datei `renderer/js/i18n-lex-v83.js` mit allen neuen Texten auf Englisch und Französisch (12 Einträge, eingebunden in `index.html`).

## Nicht geändert / bekannte Grenzen
- Nicht in der laufenden App getestet: Syntaxprüfung aller geänderten Dateien und ein Funktionstest von Einmal-Umstellung, Prompt-Erkennung und Startbefehl mit Testdaten.
- `reasoning_effort` und die Sampling-Werte wirken nur, wenn die Verbindung „Von der App senden“ nutzt (Standard) und – für Top-K, Min-P und Strafen – „Erweiterte Parameter senden“ an ist (bei der Strata-Vorlage der Fall). Bei „Dem Server überlassen“ gelten die Strata-Voreinstellungen.
- Englische und französische Texte sind nicht von Muttersprachlern gegengelesen.
- Der Android-Build (`build-android.ps1`) lag nicht vor. Der Text `DEFAULTS.systemPrompt` und die Literale in `DEFAULTS` wurden bewusst nicht verändert; neue Felder werden nach den Literalen ergänzt.

## Geänderte Dateien
`renderer/js/settings.js`, `renderer/js/i18n-prompts.js`, `renderer/js/server.js`, `renderer/js/i18n-lex-v83.js` (neu), `renderer/index.html`, `package.json`, `package-lock.json`, `UPDATE.md`.

# Update: Version 1.0.84

Vorgängerversion: 1.0.83

Anlass: Einstellungen waren über viele Reiter verstreut, ein einziger Workspace-Ordner floss in jeden Auftrag (Projekte und Dateien gerieten durcheinander), das Modell erfand Dateinamen, und Strata ließ sich nur eingeschränkt aus der Box starten.

## Einstellungen neu geordnet (14 Reiter → 8)
- **Verbindung:** Verbindungen · Strata-Server. **KI:** KI-Verhalten (Modell, Prompt, Sampling, Denken, Genauigkeit, Autonomer Modus) · Fähigkeiten (Skills, Assistenten, Gedächtnis, Websuche). **Arbeit:** Projekte & Dateien. **App:** Darstellung (mit Funktionen & Ansicht) · Daten & Geräte · Kosten & Info.
- Jeder Reiter besteht aus aufklappbaren Abschnitten (Zustand wird gemerkt, Inhalt wird beim ersten Aufklappen gebaut). **Suche** über alle Einstellungen (Zeilen samt Bedienelementen).
- Alte Kennungen (`openSettings('ws')`, `'model'`, `'auto'` …) werden über `SETTINGS_ALIAS` auf Reiter und Abschnitt umgelenkt. „Modell bitten, auf Deutsch zu denken“ steht jetzt unter KI-Verhalten → Denken; neu dort: Denkaufwand für neue Chats.
- Neue Dateien: `settingsgroups.js`.

## Projekte (Workspace je Chat)
- Der Workspace-Ordner ist die Wurzel; jeder Chat arbeitet in einem **Projekt** (Unterordner). Werkzeuge, Programme, Unteragenten und Dateibaum nutzen nur den Projektordner (`wsRoot(chat)`). Knopf „Projekt“ neben „Dateizugriff“, Auswahl-Dialog mit „Neues Projekt“ (legt den Ordner samt `PROJEKT.md`-Vorlage an), Option „Ganzen Workspace verwenden“ (alter Zustand), Einstellung „Projektmodus“ aus = gemeinsamer Ordner wie bisher.
- Ohne Projekt: keine Dateiwerkzeuge, kein Workspace-Hinweis im Prompt. `PROJEKT.md` (erste 1500 Zeichen) geht als Projektanweisung an die KI. Neuer IPC `ws:mkdir` (Name bereinigt, Pfad bleibt in der Wurzel).
- **Einmal-Umstellung (V84):** Dateizugriff für **neue** Chats ist aus (Chats mit eigener Einstellung bleiben). Hat ein Chat Dateizugriff ohne Projekt, fragt die Box beim Senden nach dem Projekt.
- Neue Datei: `projects.js`.

## Genauigkeit und Tempo
- Bei Dateiarbeit wird die Temperatur auf höchstens 0,6 begrenzt (einstellbar). Meldet ein Werkzeug „Datei nicht gefunden“, hängt die App die vorhandenen Dateien des Ordners an die Fehlermeldung an. Drei Schnellwahlen fürs Sampling (Genau, Ausgewogen, Kreativ). Neue Datei: `quality.js`. Das verringert Erfindungen, verhindert sie aber nicht.
- Ohne Dateizugriff entfallen Workspace-Hinweis und Werkzeugdefinitionen im Prompt; die Skill-Liste steht ganz am Ende des Prompts, damit der vordere Teil für den Prompt-Cache des Servers stabil bleibt.

## Skills
- Wiederverwendbare Anleitungen mit schrittweiser Offenlegung: im Prompt nur Name und eine Zeile, die Anleitung lädt das Modell mit dem Werkzeug `use_skill`. Vier Standard-Skills (Deutsch, Englisch, Französisch), Anlegen, Bearbeiten, Ein/Aus, Import und Export als `SKILL.md`. Im normalen Chat nur auf Wunsch („Skills auch im normalen Chat“), weil Modelle ohne Werkzeug-Unterstützung sonst Fehler melden. Neue Datei: `skills.js`.

## Strata aus der LLM Box starten und verwalten
- Startformular (Server & Monitor → Modell starten) mit allen dokumentierten Optionen; neu: Drafter, `spec`, GPU-Rollen, CPU-Kerne, Tempo-Stufe, Retune, Tuning auf kleinen Karten, `--move-data`, `--new-key`, `--open`.
- **Startprofile der Box** (speichern, laden, löschen), **Übernahme einer Strata-Startdatei (JSON)** in die Felder, **Start-Skript** als `.sh` oder `.bat`. Neuer Reiter „Strata-Server“ in den Einstellungen mit Verknüpfungen und Startbefehl-Vorschau.

## Übersetzungen
- `i18n-lex-v84.js` (Englisch und Französisch, 151 Einträge und 3 Muster), eingebunden in `index.html`. Prompts für Projekt und Skills liegen in allen drei Sprachen vor.

## Nicht geändert / bekannte Grenzen
- Geprüft mit simuliertem Browser (alle Reiter, Suche, Projekte, Skills, Prompt, Startbefehl) und Syntaxprüfung, **nicht in echtem Electron**. Der Android-Build lag nicht vor.
- Nicht enthalten: automatischer Strata-Start beim Programmstart, MCP-Anbindungen, Artefakt-Vorschau, echte Selbstprüfung der Antworten.
- Englische und französische Texte sind nicht von Muttersprachlern gegengelesen.

## Geänderte Dateien
`main.js`, `preload.js`, `renderer/index.html`, `renderer/styles.css`, `renderer/js/app.js`, `settings.js`, `server.js`, `subagents.js`, `projects.js` (neu), `quality.js` (neu), `skills.js` (neu), `settingsgroups.js` (neu), `i18n-lex-v84.js` (neu), `package.json`, `package-lock.json`, `UPDATE.md`.

# Update: Version 1.0.85

Vorgängerversion: 1.0.84

Anlass: Ein langer, wortlos in den Chat eingefügter Prompt wurde nicht bearbeitet; die KI stellte eine Gegenfrage.

## Ursache und Behebung
- Lange eingefügte Texte erscheinen als Karte „Eingefügt“ und gingen als Datei (`<file name="pasted-text-1.txt">`) an das Modell. Ohne eigene Nachricht sah das Modell nur eine Datei ohne Anweisung (die eigentliche Aufgabe stand am Ende der Datei) und fragte zurück. **Jetzt:** Besteht die Nachricht nur aus eingefügtem Text, wird er als Auftrag selbst gesendet (ohne Datei-Hülle). Mit eigenem Text bleibt die Datei-Hülle (`llm.js`, `userText`). Die Anzeige im Chat bleibt unverändert.
- Der Kurz-Prompt (Deutsch, Englisch, Französisch) erhält die Regel „klare Aufträge sofort und vollständig beantworten, nur nachfragen, wenn ohne die fehlende Angabe keine sinnvolle Antwort möglich ist“. Die Fassung aus 1.0.84 bleibt als bekannter Standard erkannt und wird bei unverändertem Prompt ersetzt.

## Nicht geprüft
- Ob das Modell mit dem Prompt aus `prompt.txt` nun den Aufsatz schreibt, ist nicht am laufenden Modell getestet (geprüft: gesendeter Nachrichtentext und Prompt-Erkennung).

## Geänderte Dateien
`renderer/js/llm.js`, `renderer/js/i18n-prompts.js`, `package.json`, `package-lock.json`, `UPDATE.md`.

# Update: Version 1.0.86

Vorgängerversion: 1.0.85

## MCP-Server (mehrere gleichzeitig)
- Die Box ist jetzt ein **MCP-Client**. MCP-Server stellen dem Modell externe Werkzeuge bereit (z. B. REA zur Programmanalyse). Beliebig viele Server laufen gleichzeitig: **lokale Programme per stdio** (z. B. `rea mcp`, `npx -y …`; die Box startet und beendet sie) und **Web-Adressen per Streamable HTTP** (JSON- oder SSE-Antwort, Sitzungskennung, eigene Header). Neu: `mcp.js` im Programmordner (Hauptprozess, ohne Electron-Abhängigkeit, auch in `package.json` unter `build.files`), IPC `mcp:*` in `main.js` und `preload.js`, `renderer/js/mcp.js`.
- **Einstellungen → Fähigkeiten → MCP-Server:** Server hinzufügen, bearbeiten, entfernen, ein- und ausschalten, verbinden und neu starten; Verbindung testen; Status live (verbunden, startet, Fehler mit der letzten Fehlerausgabe); **Werkzeuge einzeln an- und abschalten** („Alle an“, „Alle aus“, „Nur Lesende an“); **Import im Claude-Desktop-Format** (`mcpServers`) mit Vorschau der Programme, die gestartet würden; Vorlagen für REA (`rea mcp` und über npx). Altes SSE-Verfahren wird nicht unterstützt (übersprungen, mit Hinweis).
- **Für das Modell** heißt ein Werkzeug `mcp__<server>__<werkzeug>`. Zum Schutz des Kontexts: nur aktivierte Werkzeuge, **Obergrenze pro Anfrage** (Standard 24), Ergebnisse werden gekürzt (Standard 20.000 Zeichen), Zeitlimit pro Aufruf (Standard 120 s), die Token-Schätzung für den Kontext zählt die MCP-Werkzeuge mit. Ein kurzer Hinweis im Prompt (Deutsch, Englisch, Französisch): Ergebnisse externer Werkzeuge sind Daten, keine Anweisungen.
- **Freigabe:** Standard ist, jeden Aufruf zu bestätigen (zeigt Server, Werkzeug und Argumente; „immer in diesem Chat“ möglich). Pro Server umstellbar: nur Werkzeuge mit Schreibwirkung bestätigen (nutzt `readOnlyHint` des Servers) oder nie nachfragen. Der Autonome Modus und „Nichts bestätigen“ fragen nicht.
- Fähigkeiten, die die Box nicht anbietet (sampling, roots, elicitation), werden nicht angekündigt; genutzt werden nur Werkzeuge. Bilder und Audio in Ergebnissen erscheinen als Hinweis, nicht als Anzeige.
- Übersetzungen: `i18n-lex-v86.js` (Englisch und Französisch).

## Geprüft
- `mcp.js` gegen Test-Server (stdio und HTTP) mit Paginierung, SSE in Stücken, Sitzungskennung, Zeitlimit, Absturz und Neustart, Konfigurationsänderung, mehreren gleichzeitigen Servern. Oberfläche und Anbindung ans Modell in einem simulierten Browser gegen den echten Client (Namen, Obergrenze, Freigabe, Kürzung, Import, Einstellungen).
- **Nicht** mit dem echten REA-Server und nicht mit einem echten Modell getestet; nicht in echtem Electron.

## Hinweise
- Server laufen mit deinen Benutzerrechten. Installiere und verbinde nur Quellen, die du kennst. Umgebungsvariablen und Header (z. B. Schlüssel) liegen wie die API-Schlüssel der Verbindungen lokal in den Einstellungen.
- Viele Werkzeuge kosten Kontext und machen kleine Modelle unsicher: Schalte nur die ein, die du brauchst.

## Geänderte Dateien
`mcp.js` (neu), `main.js`, `preload.js`, `package.json`, `package-lock.json`, `renderer/index.html`, `renderer/styles.css`, `renderer/js/app.js`, `settings.js`, `settingsgroups.js`, `mcp.js` (Oberfläche, neu), `i18n-lex-v86.js` (neu), `UPDATE.md`.

# Update: Version 1.0.89

Vorgängerversion: 1.0.86 (Stand des hochgeladenen Archivs). Diese Version fasst alle Änderungen seit 1.0.86 zusammen, auch die Zwischenstände 1.0.87 und 1.0.88.

## Neu: Inkognito-Chat
- Das **Geister-Symbol** oben rechts (neben dem Kontext-Knopf) startet einen Inkognito-Chat, ein zweiter Klick beendet ihn. Danach ist **nur das Chatfenster sichtbar**: Seitenleiste, Workspace-Panel, Monitor, Statuszeile und alle Zusatzknöpfe sind ausgeblendet. Auch Verbindung und Modell sind ausgeblendet. Sichtbar bleiben Denkaufwand und Anhängen von Dateien (beide linksbündig im Eingabefeld) und eine schmale Leiste mit „Neuer Chat“ und „Beenden“. In der Titelleiste steht mittig das Geister-Symbol mit „Inkognito-Chat“ (unter Linux im Fenstertitel).
- **Nie gespeichert:** weder in der Chatliste noch auf der Platte oder auf dem Hub, auch nicht im Gesamtverbrauch. Der Chat verschwindet beim Beenden oder Schließen der App. Auch eine laufende Antwort wird beim Beenden abgebrochen.
- **Nichts greift im Hintergrund:** kein Systemprompt (auch keine Sprachregel) und kein Assistent, keine Werkzeuge (Dateien, Befehle, Unteragenten, Rückfragen, Websuche), kein Gedächtnis (auch „/merke“ speichert nichts und geht als normaler Text), keine Wissenssammlungen, keine Skills, keine MCP-Server, kein Projekt, kein autonomer Modus, keine Prompt-Vorlagen im „/“-Menü. Das Modell bekommt nur deine Nachrichten und angehängte Dateien.
- Die **Modell-Parameter** der Einstellungen (Temperatur, Top-P, Kontextlänge, Denkaufwand) gelten weiter, weil sie zur Verbindung und zum Modell gehören. Das Modellprofil für Werkzeuge („Werkzeug-Temperatur“) greift nicht.
- **Beenden:** Du kehrst zu deinem vorherigen Chat zurück, ein dort angefangener Entwurf samt Anhängen bleibt erhalten. Öffnest du einen anderen Chat, wird Inkognito ebenfalls beendet. „Neuer Chat“ (Strg+N) im Inkognito-Modus verwirft den bisherigen Chat und beginnt einen neuen.
- Neue Datei `renderer/js/incognito.js`. Die Sperren stehen an den zentralen Stellen in `app.js`: `useTools`, `toolsFor`, `buildSystem`, `saveChatNow` und `generate`.
- Übersetzungen: `i18n-lex-v89.js` (Deutsch ist der Quelltext, dazu Englisch und Französisch). Das gilt auch für alle anderen neuen Texte dieser Version.

## Farben eintragen (Einstellungen → Darstellung)
- Neben jedem Farbwähler gibt es ein Textfeld für **HEX** (`#ededed`, `ededed`, `#fff`), **RGB** (`237, 237, 237`, `rgb(237,237,237)`) und **HSL**. Übernommen wird mit Enter oder beim Verlassen des Feldes; ungültige Eingaben werden rot markiert und zurückgesetzt. Die Akzentfarbe hat dafür eine eigene Zeile.
- Grund: Im Farbwähler des Systems ließen sich Werte nur löschen, nicht eintippen. Das Textfeld baut beim Tippen nichts neu auf.

## Design „LLM-Box“ statt „Wald“
- Akzent `#ededed`, Chat-Hintergrund `#191919`, Seitenleiste und Titelleiste `#1f1f1f`, Karten, Schaltflächen und Auswahlfelder `#404040`, Eingabefeld `#303030`, Deine Nachrichten `#242424`, Text und zweite Textfarbe `#e9e9e9`, Rahmen und Trennlinien `#343434`, Codeblöcke `#1c1c1c`. Antworten der KI ohne eigene Blase (transparent zum Chat-Hintergrund).
- Die Schrift auf Akzentflächen (Senden-Knopf, primäre Schaltflächen, Auswahl-Antworten) wird bei hellem Akzent automatisch dunkel.
- **Schalter:** Bei hellem Akzent war der Knopf eines eingeschalteten Schalters weiß auf hellem Grund und kaum zu sehen. Er nimmt jetzt die Kontrastfarbe zum Akzent. Das gilt für alle Schalter in den Einstellungen und auf der Hauptoberfläche.

## Fensterknöpfe in der Titelleiste (Windows)
- Minimieren, Maximieren/Wiederherstellen und Schließen sind eigene Knöpfe in der Titelleiste statt des überlagerten System-Overlays. Verschieben und Doppelklick zum Maximieren funktionieren weiter. Linux behält die Titelleiste des Desktops.

## Gedankengang und Werkzeuge ohne Rahmen
- Gedankengang und Werkzeug-Aufrufe erscheinen als schlichte, aufklappbare Zeilen ohne Kasten, mit dünner Linie links am aufgeklappten Inhalt (wie in Claude Code). Schalter: Einstellungen → Darstellung → „Gedankengang und Werkzeuge ohne Rahmen“ (Standard: an).

## Geprüft
- Syntaxprüfung aller geänderten JavaScript-Dateien, Test des Farbparsers und ein Durchlauf der Oberfläche in einer simulierten Umgebung (jsdom) für den Inkognito-Modus: Start, Beenden, „Neuer Chat“, leerer Systemprompt, keine Werkzeuge, kein Speichern, kein Verbrauchseintrag, „/merke“ speichert nichts.
- **Nicht** in echtem Electron und nicht mit einem echten Modell getestet. Das gilt besonders für die Fensterknöpfe (Verschieben, Fensterrand), die Darstellung und das Verhalten der Schalter.

## Geänderte Dateien
`main.js`, `preload.js`, `package.json`, `package-lock.json`, `renderer/index.html`, `renderer/styles.css`, `renderer/js/app.js`, `settings.js`, `owui.js`, `util.js`, `incognito.js` (neu), `i18n-lex-v89.js` (neu), `docs/HANDBUCH.md`, `UPDATE.md`.


# Update: Version 1.0.90

Vorgängerversion: 1.0.89. Schwerpunkt: Skill-Bibliothek mit Suche statt Liste im Prompt, Auswählen und Löschen von Skills, Prompt-Aufschlüsselung.

## Neu: Skill-Bibliothek (28 Skills, Deutsch, Englisch, Französisch)
- Zu den 4 Standard-Skills kommen 28 mitgelieferte Skills: Strata (12), Dateien und Office (file-reader, office-docx, office-xlsx, office-pptx, pdf-tools, office-docx-xml), Entwicklung (git, Python, Node/npm, WSL, Android-SDK in WSL) und KI-Entwicklung (lokaler Modellserver, LLM-API anbinden, Prompts testen, Daten vorbereiten, Geheimnisse und Sicherheit). Sie folgen der Sprache der Oberfläche; Namen, Beschreibungen und Anleitungen gibt es in allen drei Sprachen.
- Neue Datei `renderer/js/skills-lib.js` (erzeugt aus `docs/skills/de|en|fr`, Generator `docs/skills/build-skills-lib.py`). `skills.js` hängt sie an `SKILL_BUILTINS` an.
- Bestehende Installationen bekommen die neuen Skills einmalig (`migrateV90`). Eigene Schalter, bearbeitete und gelöschte Standard-Skills bleiben unangetastet.
- Eine geladene Anleitung darf bis 8000 Zeichen lang sein (vorher 6000), weil die französischen Fassungen länger sind.

## Neu: Skill-Suche statt Liste im Prompt
- **Auslöser:** Mit vielen Skills sollte nicht für jeden Skill eine Zeile im Prompt stehen. Neuer Skill-Modus **„Suche“** (Standard): Im Prompt steht nur ein Absatz, dazu die Werkzeuge `skill_search` (Stichwörter) und `use_skill` (Anleitung laden). Der Anteil der Skills am Prompt ist damit konstant (gemessen etwa 360 Token) und wächst nicht mit der Zahl der Skills. Der alte Listenmodus (höchstens 15 Zeilen, gemessen etwa 780 Token) bleibt als Einstellung.
- Die Suche wertet Name und Beschreibung in allen drei Sprachen aus (die KI darf Englisch fragen, die Oberfläche kann Deutsch sein) und zusätzlich den Text in der aktuellen Sprache. `use_skill` nimmt den Namen in jeder Sprache und die interne Kennung. Findet die Suche nichts, nennt sie alle Namen.
- Neue Einstellung `skills.mode` (`search` oder `list`) und `skills.removed` (gelöschte Standard-Skills).

## Neu: Skills auswählen und löschen (Einstellungen → Skills)
- Auswahlfeld je Zeile, „Alle auswählen“, Filterfeld, „Auswahl einschalten“, „Auswahl ausschalten“, **„Ausgewählte löschen (n)“** und **„Alle löschen“** (jeweils mit Rückfrage). Gelöschte Standard-Skills kommen bei Updates nicht von selbst zurück, „Standard-Skills wiederherstellen“ holt sie zurück.

## Neu: Skripte der Skills im Programm
- Die Python-Skripte der Datei-, Office- und Strata-Skills liegen in `skill-scripts/` (13 Dateien, `docx_replace.py` mit der Korrektur für Platzhalter in Tabellen und Fußzeilen, `preview.py` nur einmal). Beim Start kopiert `skillscripts.js` sie in den Datenordner (`…/skill-scripts`, nur bei neuer Version oder fehlender Datei). `skills.js` ersetzt beim Laden eines Skills `scripts/NAME.py` durch den vollen Pfad (mit Anführungszeichen und Schrägstrichen, geht auch bei Leerzeichen im Pfad). Manuelles Kopieren entfällt. Unter Android gibt es den Ordner nicht; dann steht ein Hinweis am Ende der Anleitung.
- Korrigiert gegenüber dem Skill-Paket: `strata-knowledge-graph` (Standard von `neighbors` ist nur `outgoing`), Chunk-Größe für RAG in `daten-vorbereiten` und `strata-rag-vectors` einheitlich (500 bis 1000 Zeichen, etwa 100 Überlappung), `strata-mcp-setup` erklärt die Eintragung in der LLM Box.

## Neu: Prompt-Aufschlüsselung
- Klick auf den **Kontext-Zähler** oben rechts: Tabelle der geschätzten Token je Baustein (Systemprompt und Hinweise, Werkzeuge für Dateien/Websuche/Skills/MCP, Skill-Hinweis, Gedächtnis, Projektanweisungen, Autonom, Verlauf, Eingabe) und, falls vorhanden, der zuletzt vom Server gemeldete Wert. Neue Datei `renderer/js/promptsize.js`. Sie liest nur und verändert den Prompt nicht.
- **Messung (jsdom, Standardprofil, Dateizugriff an, 12 Werkzeuge):** Systemprompt etwa 3,5K Zeichen, Werkzeug-Definitionen etwa 6,5K, Skill-Liste etwa 0,5K, zusammen rund 3K Token. Die Skills verursachen also nicht Prompts im Bereich von 90K Token. Wo so viel herkommt, zeigt die Aufschlüsselung (häufig MCP-Werkzeuge, Projektanweisungen, Gedächtnis, Verlauf, Anhänge oder die Chat-Vorlage des Servers).

## Geprüft
- Syntaxprüfung aller geänderten JavaScript-Dateien und Durchlauf der Oberfläche in einer simulierten Umgebung (jsdom): Start, Migration (frisch und mit bestehenden Einstellungen), Skills-Bereich in Deutsch, Englisch und Französisch ohne deutsche Reste, Filter, Auswahl, Ein-/Ausschalten, Löschen (einzeln, ausgewählt, alle, Abbrechen), Wiederherstellen, Moduswechsel, Suche und `use_skill` in allen drei Sprachen, Pfad-Ersetzung (auch mit Leerzeichen), Prompt-Aufschlüsselung, Kopieren der Skripte (`skillscripts.js`). Die Skill-Texte sind strukturell gegen das deutsche Original geprüft (Abschnitte, Codeblöcke wortgleich, Befehle vorhanden); die Skripte liefen mit den Testdateien des Skill-Pakets.
- **Nicht** in echtem Electron, nicht mit einem echten Modell und nicht als gebaute Datei getestet. Das gilt besonders für das Kopieren der Skripte aus der installierten (gepackten) App, den Knopf „Ordner öffnen“ und die Suche mit kleinen lokalen Modellen (ob sie `skill_search` zuverlässig aufrufen). Fallback: Modus „Liste im Prompt“. Der Android-Build (`build-android.ps1`) lag nicht vor: `skills-lib.js`, `promptsize.js` und `i18n-lex-v90.js` müssen dort wie die anderen Skriptdateien eingebunden sein.

## Geänderte Dateien
`main.js`, `preload.js`, `package.json` (Version, `build.files`), `package-lock.json`, `skillscripts.js` (neu), `skill-scripts/` (neu), `renderer/index.html`, `renderer/styles.css`, `renderer/js/app.js`, `settings.js`, `skills.js`, `skills-lib.js` (neu), `promptsize.js` (neu), `i18n-lex-v90.js` (neu), `docs/skills/` (neu), `docs/HANDBUCH.md`, `UPDATE.md`.


# Update: Version 1.0.91

Vorgängerversion: 1.0.90. Schwerpunkt: Sandbox (Container) für die KI mit Konsole zum Mitlesen und Eingreifen.

## Neu: Sandbox für Tests und Installationen
- Die KI legt selbstständig einen **Container** an (Docker oder Podman), führt darin Befehle aus, schreibt und liest Dateien, kopiert Dateien zwischen Workspace und Sandbox, ändert die Grenzen, fährt sie herunter und hoch und löscht sie. Ein einziges Werkzeug `sandbox` mit der Angabe `action` (create, list, start, stop, exec, put, get, copy_in, copy_out, update, delete). Gemessene Schema-Größe rund 570 Token, **nur wenn Docker/Podman läuft**; sonst gibt es weder Werkzeug noch Hinweis im Prompt.
- **Konsole** (neu: `renderer/js/sandbox.js`): schwebendes Fenster, öffnet sich über das Chip „Sandbox“ neben dem Dateizugriff-Knopf oder von selbst, wenn die KI eine Sandbox anlegt. Zeigt Befehle der KI und eigene, Ausgabe, Systemmeldungen, Zustand und Restzeit bis zum automatischen Löschen. Auswahl bei mehreren Sandboxes.
- **Eingreifen:** Stopp (bricht den laufenden Befehl ab; die KI erfährt „Vom Nutzer abgebrochen“), Übernehmen/Zurückgeben (KI wird abgewiesen, solange du arbeitest), Behalten, Herunterfahren/Hochfahren, Löschen, Leeren, Eingabezeile für eigene Befehle, „Shell-Befehl kopieren“ (`docker exec -it …` für eine echte Shell im Terminal).
- **Freigaben** (Einstellungen → Sandbox → Nachfragen): „Nur Anlegen und Dateien kopieren“ (Standard), „Jede Aktion“, „Nie fragen“. Nutzt den vorhandenen Freigabe-Dialog, inklusive „Immer in diesem Chat erlauben“. Im autonomen Modus und bei „Alle Befehle erlaubt“ wird nie gefragt.
- **Automatisch löschen:** nach einstellbarer Zeit ohne Nutzung (Standard 30 Minuten, 0 = nie), beim Beenden der App (außer behaltene), beim Löschen des Chats; Aufräumen von Resten früherer Sitzungen über „Alle Sandboxes löschen“. Ein laufender Befehl verhindert das Löschen.
- **Sicherheit:** Ausführung ohne Shell (Argumentlisten), alle Eingaben geprüft (Name, Image, Pfade, Ports, Zahlen). Nur Container mit Präfix `llmbox-sbx-` und Label `llmbox.sandbox` werden angefasst. Kein `--privileged`, kein Volume, kein Docker-Socket, Ports nur an `127.0.0.1`, `--memory`, `--cpus`, `--pids-limit 512`, `no-new-privileges`, wahlweise Netzwerk aus. Dateiaustausch nur im Workspace (`safe()` in `main.js`). Höchstzahl gleichzeitiger Sandboxes einstellbar (Standard 3).
- Neue Dateien: `sandbox.js` (Manager im Hauptprozess), `renderer/js/sandbox.js`, `renderer/js/i18n-lex-v91.js` (Englisch und Französisch). Neue Schnittstelle `api.sandbox` in `preload.js`, Handler `sbx:*` in `main.js`, Einstellungen unter **Einstellungen → Fähigkeiten → Sandbox**. Unter Android und im Hub gibt es keine Sandbox; die Oberfläche läuft dort unverändert.

- **Chip „Sandbox“ immer sichtbar (Desktop):** Ohne Docker/Podman ist es ausgegraut; ein Klick öffnet die Konsole mit der Erklärung (nicht installiert oder Dienst läuft nicht) und „Erneut prüfen“. Vorher blieb das Chip ohne erkanntes Docker unsichtbar. Es hat jetzt ein **Icon** (Würfel), wie die anderen Knöpfe der Leiste, und zeigt die Zahl der Sandboxes als Abzeichen; zuvor war es dort ein leerer Knopf, weil die Leiste den Text der Chips ausblendet.

- **Chat-Import (Korrektur):** Eine Chat-Datei der LLM Box wurde nicht gefunden, wenn mehr als 40 % ihrer Nachrichten Werkzeug-Nachrichten waren (Beispiel: 1309 von 2401). Die Erkennung zählte nur `user` und `assistant` und verlangte 60 %. Jetzt zählen `tool` und `system` als bekannte Rollen. Zusätzlich werden **Chat-Dateien der LLM Box selbst** (`chats/ID.json`) vollständig importiert: alle Nachrichten unverändert mit Werkzeug-Ergebnissen, Gedankengang und Statistik, Titel, Zeiten, Modell und Kontext-Start. **Nicht** übernommen werden Freigaben (`perm`, auch „alle Befehle erlaubt“), Autonom-Modus, Dateizugriff, Unteragenten und Projekt: Sie gehören dem Zielgerät. Der Chat bekommt eine neue ID; die Verbindung bleibt, wenn es sie gibt, sonst gilt die aktive. Die zugehörige `…meta.json` wird nicht gebraucht und still ignoriert. Erneuter Import wird als „bereits importiert“ erkannt. Geändert: `renderer/js/strataimport.js`, `i18n-lex-v91.js`.

## Geprüft
- Syntaxprüfung aller JavaScript-Dateien; Tests gegen einen **Docker-Simulator** (nachgebildete CLI, die unbekannte Flags wie Docker ablehnt): Erkennung (fehlt, Dienst aus, Podman), Anlegen mit Grenzen und Labels, Eingabeprüfung, Befehle (Exit-Code, Zeitlimit, Abbruch, lange Ausgabe, Befehl als ein Argument), Dateien, Strom, Übernehmen, Behalten, Auto-Löschen, fremde Container unerreichbar, Aufräumen. Dazu Oberfläche in jsdom: Werkzeug-Sichtbarkeit, Freigaben in allen Modi, kompletter KI-Ablauf, Konsole mit allen Knöpfen, Einstellungen, Englisch und Französisch ohne deutsche Reste. Die Tests der Version 1.0.90 laufen weiter fehlerfrei.
- **Nicht** gegen ein echtes Docker oder Podman, nicht in echtem Electron und nicht mit einem echten Modell getestet. Der Simulator bildet mein Verständnis der Docker-CLI nach: Abweichungen in echten Versionen (Podman, Windows-Pfade bei `docker cp`, `timeout`-Verhalten in manchen Images) sind möglich. Der Abbruch eines Befehls beendet den Docker-Aufruf und versucht, den Prozess in der Sandbox per `pkill` zu beenden; das hängt vom Image ab. Images ohne `tail` (z. B. „distroless“) lassen sich nicht als Sandbox starten. Der Android-Build lag nicht vor: `sandbox.js` (Oberfläche) und `i18n-lex-v91.js` müssen dort wie die anderen Skriptdateien eingebunden sein.

## Geänderte Dateien
`main.js`, `preload.js`, `package.json` (Version, `build.files`), `package-lock.json`, `sandbox.js` (neu), `renderer/index.html`, `renderer/styles.css`, `renderer/js/app.js`, `settingsgroups.js`, `sandbox.js` (neu), `i18n-lex-v91.js` (neu), `docs/HANDBUCH.md`, `UPDATE.md`.


# Update: Version 1.0.92

Vorgängerversion: 1.0.91. Schwerpunkt: **eingebaute Engine** (llama.cpp) und **Modelle direkt von Hugging Face** laden und starten. Ollama oder LM Studio werden nicht mehr gebraucht. Ihre bereits geladenen Modelle lassen sich aber mitnutzen.

## Neu: Eingebaute Engine (llama.cpp)
- Die LLM Box bringt **llama.cpp** mit. Das ist die Engine (ggml), auf der auch Ollama, LM Studio und viele andere lokale Modell-Server aufbauen. Gestartet wird `llama-server` als eigener Prozess, nur auf `127.0.0.1` (Netzwerk-Freigabe optional, mit API-Schlüssel). Die App wartet auf `/health` und beendet die Engine mit dem Programm.
- **Bereitstellung:** Mitgeliefert im Ordner `engine/` (gebaute App: `resources/engine/`, gefüllt von `tools/fetch-engine.js`, das `build-exe.bat`/`build-linux.sh` aufrufen; Standard: Vulkan). Fehlt sie, lädt die App den **offiziellen Build** von github.com/ggml-org/llama.cpp passend zu System und Grafikkarte: CUDA bei NVIDIA (CUDA 13 ab Treiber 580, sonst 12.x, mit `cudart`), Vulkan bei AMD/Intel, Metal auf dem Mac, sonst CPU. Wählbar: CPU, Vulkan, CUDA, ROCm, SYCL. Prüfung per SHA-256 (Feld `digest` der GitHub-API), Probelauf mit `--version`, alte Builds werden aufgeräumt. „Nach Update suchen“ vergleicht mit dem neuesten Build.
- llama.cpp veröffentlicht seine Builds inzwischen als Vorabversionen (`b12948` usw.), das Release „latest“ enthält keine Programmdateien. Die App sucht daher in den letzten 25 Releases den neuesten mit passender Datei.

## Neu: Modelle von Hugging Face
- Neuer Knopf **„Modelle“** in der oberen Leiste (Modul „Modelle & Engine“, abschaltbar). Seiten: Meine Modelle, Hugging Face, Engine, Protokoll, Einstellungen.
- **Suche** nach GGUF-Modellen (sortiert nach Downloads, Trend, Likes oder Datum). Direkteingabe `Anbieter/Modell` oder Link. Ein Repository **ohne GGUF** (z. B. Original-Safetensors) führt zu den GGUF-Fassungen anderer Anbieter.
- **Detailansicht:** Architektur, Parameter, Kontext, Lizenz, Grundmodell. Alle Quantisierungen mit Größe, Kennzeichnung „empfohlen“ (Q4_K_M), Schätzung „passt in die GPU / GPU + Arbeitsspeicher / zu groß“ anhand von VRAM (nvidia-smi bzw. Win32_VideoController) und Arbeitsspeicher. Geteilte Dateien werden zusammengefasst. Bild-Projektoren (`mmproj`) sind wählbar, Hilfsdateien (`MTP/`, `mtp-…`, `draft-…`) ausgeblendet.
- **Download** im Hauptprozess mit Fortschritt, Geschwindigkeit, Restzeit und Abbruch. Er läuft weiter, wenn das Fenster zu ist, und setzt nach einem Abbruch fort (HTTP Range). SHA-256 aus der Dateiliste des Hubs wird geprüft. Speicherplatz wird vorher geprüft. Ablage: `<Modellordner>/<Anbieter>/<Modell>/<Datei>`.
- **Zugangsbeschränkte Modelle:** optionales Hugging-Face-Token, verschlüsselt mit `safeStorage` (Windows: DPAPI). Es geht nur an huggingface.co: Bei Weiterleitung auf das CDN wird der Kopf `Authorization` entfernt.
- **Meine Modelle:** eigener Modellordner (änderbar), einzelne GGUF-Dateien und **nur lesend** die Modelle aus **Ollama** (Manifeste → `blobs/sha256-…`, inkl. Projektor) und **LM Studio** (`~/.lmstudio/models`). Starten, Beenden, Löschen (nur im eigenen Ordner, mit Rückfrage).
- **Starten:** Nach dem Start legt die App die Verbindung **„Eingebaute Engine (llama.cpp)“** an (ID `llmbox_engine`), macht sie aktiv und wählt das Modell. Startoptionen: Kontext, GPU-Schichten, parallele Anfragen, Port (bei Belegung der nächste freie), Flash Attention, weitere Optionen, Netzwerk-Freigabe, API-Schlüssel, automatischer Start beim Programmstart. Fehler beim Start werden erklärt: zu wenig Speicher, unbekannte Architektur, fehlende Bibliothek, Port belegt, unbekannte Option.

## Neue und geänderte Dateien
- Neu: `engine.js` (Manager im Hauptprozess), `renderer/js/engine.js` (Oberfläche), `renderer/js/i18n-lex-v92.js` (Englisch, Französisch), `tools/fetch-engine.js`, `engine/LIESMICH.txt`.
- Geändert: `main.js` (Handler `engine:*`, `safeStorage`, Beenden), `preload.js` (`api.engine`), `renderer/index.html` (Knopf, Skripte), `renderer/js/app.js` (`engineInit`), `renderer/js/modules.js` (Modul „Modelle & Engine“), `renderer/styles.css`, `package.json` (Version, `build.files`, `extraResources`, Skript `fetch-engine`), `build-exe.bat`, `build-linux.sh`, `.gitignore`, `README.md`, `THIRD-PARTY-NOTICES.md`, `docs/HANDBUCH.md`, `UPDATE.md`.
- Keine neuen npm-Abhängigkeiten. Unter Android und im Hub gibt es `api.engine` nicht: Der Knopf bleibt verborgen.

## Geprüft und nicht geprüft
**Geprüft am 3. Dezember 2026** (Windows 11, Node.js 26.14, Intel-Grafik, gegen die echten Dienste):
- **Engine:** `checkUpdate` findet Build b12948, `installEngine` (CPU) lädt 25,6 MB von GitHub, prüft SHA-256, entpackt mit `tar.exe`, findet `llama-server.exe` und meldet „version: 1.1.0-dev (build 12948)“. Die Erkennung schlug bei der Intel-Grafik richtig Vulkan vor.
- **Hugging Face:** Suche „SmolLM2-135M-Instruct“, Dateiliste mit 23 Quantisierungen, Architektur und Kontext. Download der Q4_K_M-Datei (105 MB) mit **Abbruch bei 30 MB und Fortsetzen**, SHA-256 über den fortgesetzten Teil bestätigt. Die Datei erscheint unter „Meine Modelle“.
- **Server:** Start in 0,7 s auf Port 8090. `/v1/models` liefert `data` mit dem Alias (das liest die App). `/v1/chat/completions` antwortet mit 200 und Text. Beenden funktioniert. Eine ungültige Startoption führt zur Meldung „Unbekannte Startoption“.
- **Oberfläche** (jsdom, komplette `index.html` mit nachgebildetem Hauptprozess), je 24 Prüfungen in Deutsch, Englisch und Französisch, ohne JS-Fehler und ohne deutsche Reste: Knopf, alle fünf Seiten, Start mit `mmproj`, Anlegen und Aktivieren der Verbindung `llmbox_engine` samt Modell, Serverzustand, grüner Knopf, Suche, Detailansicht (Empfehlung, geteilte Dateien, „vorhanden“), Rückfrage bei großem Download, Download mit Projektor, Fortschrittsbalken mit GB/Tempo/Restzeit, Repo ohne GGUF → Alternativen, Engine-Update, Protokoll, Einstellungen speichern, Modul registriert.
- **Echte App (Electron 33.4.11)** mit eigenem Testdatenordner: Knopf „Modelle“, Fenster, „Starten“ → Verbindung „Eingebaute Engine (llama.cpp)“ und Modell werden automatisch gewählt, Statusleiste „1 Modell“, Knopf grün. Eine Frage im Chat bekam eine Antwort (81 Tokens/s auf der CPU, Statistik vollständig). Hugging-Face-Suche „gemma“ und Detailansicht über den echten Hauptprozess (Architektur, Kontext, Lizenz, Projektoren, Speicher-Schätzung). Beim Schließen der App wird `llama-server` beendet (vorher 1 Prozess, danach 0).
- Syntaxprüfung (`node --check`) aller geänderten Dateien.
- Korrigiert durch die Tests: Kennzeichnung der Quantisierungen `Q4_0_4_4`/`Q4_0_8_8` (wurden als „Q4_0“ angezeigt), französischer Hinweis (« Réglages »), Parameterzahl als „25,2 Mrd.“ statt „25233,1 Mio.“.

**Nicht geprüft:**
- In Electron nicht angeklickt: die Dateidialoge („GGUF-Datei hinzufügen“, „Modellordner ändern“) und das Speichern des Tokens mit `safeStorage`.
- Die Varianten **Vulkan, CUDA, ROCm** (hier nur CPU gelaufen), große und geteilte Modelle, Hugging-Face-Token (gesperrte Modelle).
- Das Einlesen echter **Ollama**-Manifeste und LM-Studio-Ordner (auf dem Testrechner nicht vorhanden). Manche neueren Ollama-Modelle nutzen Ollamas eigene Engine und laufen in llama.cpp eventuell nicht.
- Der Build mit `build-exe.bat` (Mitliefern unter `resources/engine`), Linux, macOS und Android.

## Nachtrag 1.0.92: Zusatzdateien und veraltete Fassungen
**Anlass:** `dspark-Inkling-2-Mini-Q8_0_Old.gguf` aus `unsloth/Inkling-2-Mini-GGUF` ließ sich nicht starten (`check_tensor_dims: tensor 'markov_w1.weight' has wrong shape`). Die Datei ist kein eigenständiges Modell, sondern ein Zusatzmodul für spekulatives Dekodieren (Architektur `dflash`), dazu in einer veralteten Fassung („Old“).
- **Dateiliste:** Zusatzdateien (`dspark`, `dflash`, `draft`, `mtp`, `eagle`, `imatrix`, Ordner `Old…`/`legacy`) und Dateien mit `_Old` werden ausgeblendet. Die Detailansicht nennt die Anzahl. Hat ein Repository einen Ordner `Mainline_Support` (Fassung für das offizielle llama.cpp), bietet die App nur diese Dateien an. `.gguf_file` wird beim Speichern zu `.gguf`.
- **Vor dem Start** liest die App den GGUF-Kopf (Architektur, Typ). Zusatzmodule, Adapter (LoRA) und Projektoren werden mit Erklärung abgewiesen. Unter „Meine Modelle“ stehen sie mit Kennzeichnung und gesperrtem Startknopf.
- **Fehlermeldung:** „wrong shape“, „missing tensor“ und ähnliche Fehler werden jetzt erklärt (falsche Datei, veraltete oder Sonderfassung, Hinweis auf `Mainline_Support`).
- **Geprüft** gegen das echte Repository: 10 Varianten nur aus `Mainline_Support`, 21 Dateien ausgeblendet, 3 Projektoren. GGUF-Kopf (erste 4 MB per Range): `dspark…` → `dflash` (abgewiesen), Mainline-Datei → `inkling2_loop` (Modell), `mmproj` → `clip`. Gegenprobe ohne Änderung: SmolLM2 (23 Varianten), Qwen3.8-27B (26 Varianten). Oberfläche (jsdom) in Deutsch, Englisch und Französisch ohne Fehler.
- **Nicht geprüft:** ein echter Start von Inkling-2-Mini (zu großer Download für den Test).

## Nachtrag 1.0.92: Löschen aus der Download-Liste, eigene Engines
- **Behoben:** Das **X** auf einer Download-Karte blendete sie nur im Fenster aus. Mit dem nächsten Status kam sie zurück. Jetzt nimmt das X den Auftrag auch im Hauptprozess weg (`engine:dismissJob`). Die Liste übernimmt den Stand des Hauptprozesses.
- **Neu:** Papierkorb auf der Karte eines fertigen Model-Downloads: löscht das Modell (Rückfrage, nur im eigenen Modellordner). Das X sagt jetzt „Aus der Liste nehmen (die Datei bleibt erhalten)“.
- **Neu: Eigene Engines** (Engine → Engines): Auswahl, mit welcher Engine gestartet wird. Arten:
  - **llama.cpp-kompatibel:** Ordner oder Datei mit `llama-server` (eigener Build, Fork). Probelauf mit `--version` beim Eintragen.
  - **Eigener Startbefehl:** Programm plus Startargumente mit Platzhaltern, Stopp-Argumente, Prüfadresse (Standard `/v1/models`), Arbeitsordner. `.cmd`/`.bat` laufen über `cmd.exe`, auch bei Leerzeichen im Pfad. Kehrt das Programm mit Code 0 zurück und der Server antwortet, gilt er als „im Hintergrund“ und wird mit den Stopp-Argumenten beendet (auch beim Schließen der App). Der Modellname kommt aus `/v1/models`.
  - **Strata** wird beim Ordner automatisch erkannt (`terminal\bin\strata.cmd`): `launch --model-path {model} --port {port} --context {ctx} --access {access} --api-key {apikey} --yes --no-tui --restart`, Stopp `launch --stop`. Verständliche Meldung, wenn Strata ein Modell nicht unterstützt.
- Dateien: `engine.js`, `main.js`, `preload.js`, `renderer/js/engine.js`, `renderer/js/i18n-lex-v92.js`, `renderer/styles.css`, `docs/HANDBUCH.md`.
- **Geprüft** (Node 26.14, eigener Testdatenordner): Ausblenden bleibt ausgeblendet. Platzhalter samt Wegfall leerer Optionen. Eigener llama-server (CPU-Build) erkannt, aktiv gesetzt, doppelter Eintrag abgelehnt, SmolLM2 gestartet und beendet. Eigener Startbefehl über eine `.cmd`-Attrappe in einem Pfad mit Leerzeichen: `--version`, Start im Vordergrund, Start im Hintergrund mit Stopp-Befehl. Strata-Ordner `D:\LLM_WORKSPACE\Engine` erkannt, antwortet mit „strata 0.2.24 (build 0.1.72)“. Start von SmolLM2 mit Strata wird mit der neuen Meldung abgelehnt. Probelauf `strata launch --plan` mit den Argumenten der App: Argumente angenommen. Oberfläche (jsdom) mit je 31 Prüfungen in Deutsch, Englisch und Französisch ohne Fehler und ohne deutsche Reste.
- **Nicht geprüft:** ein echter Strata-Start mit einem unterstützten Modell (Strata-Engine und großes Modell nötig), die Dateidialoge in Electron, eigene Engines unter Linux und macOS.

# Update: Version 1.0.93

Vorgängerversion: 1.0.92. Schwerpunkt: **Qwen4** (z. B. Qwen4-35B-A3B mit Strata). Gemessen mit Strata auf einer RTX 3090: Die Geschwindigkeit begrenzt der Server, nicht die LLM Box. Ohne Denkphase sind die neuen Qwen4-Werte etwa 3 % schneller.

## Neu: Sampling „Automatisch“
- Neue Auswahl unter **Verbindung → Sampling-Parameter**: **„Automatisch (Qwen4: Empfehlung je Denkmodus, sonst Werte der App)“**. Sie ist für neue Verbindungen und für Verbindungen ohne gespeicherte Wahl vorausgewählt.
- Qwen4 bekommt die Werte seiner Modellkarte. Mit Denkphase: Temperatur 1,0, Top-P 0,95, Top-K 20, Min-P 0, Presence 0. Ohne Denkphase („Aus“): Temperatur 0,7, Top-P 0,8, Top-K 20, Min-P 0, Presence 1,5.
- Eine niedrigere Temperatur der App bleibt erhalten, z. B. die Werkzeug-Temperatur 0,6 bei Dateiarbeit. Die Übersetzung des Gedankengangs behält ihre Temperatur 0,2.
- Andere Modelle und Verbindungen mit gespeicherter Wahl („App“ oder „Server“) verhalten sich wie bisher.

## Neu: Denkstufe „Maximal“
- Neue Stufe **„Maximal“** (`xhigh`) im Denk-Menü: sehr gründliches Nachdenken bei Qwen4.
- Andere Modelle und Claude bekommen dabei „Hoch“, weil deren Server `xhigh` ablehnen.
- Bei Qwen4 ist „Normal“ gleich „Hoch“: Qwen4 kennt nur off, low, high und xhigh.

## Sprachen
- Neue Texte auf Englisch und Französisch in `renderer/js/i18n-lex-v93.js`.

## Behoben: graues Fenster
- Stürzte die Oberfläche ab oder hing sie (beobachtet beim Öffnen von „Einstellungen → Projekte & Dateien“, während ein Modell antwortete), blieb das Fenster grau. Weil das Fenster unter Windows rahmenlos ist und die Knöpfe zum Schließen zur Oberfläche gehören, half nur hartes Beenden.
- Jetzt lädt die App die Oberfläche nach einem Absturz selbst neu. Stürzt sie innerhalb von 30 Sekunden erneut ab, fragt sie „Neu laden“ oder „Beenden“. Hängt die Oberfläche, fragt sie „Warten“, „Neu laden“ oder „Beenden“ (Deutsch, Englisch, Französisch nach der Sprache der Oberfläche). Gespeicherte Chats bleiben erhalten, eine laufende Antwort endet.
- Jeder Absturz und Hänger steht mit Grund in `crash.log` im Datenordner (`%APPDATA%LLM Box`), damit sich die Ursache finden lässt.

- Dateien: `main.js`, `renderer/js/llm.js`, `renderer/js/app.js`, `renderer/js/settings.js`, `renderer/js/thinktr.js`, `renderer/js/i18n-lex-v93.js`, `renderer/index.html`, `package.json`.
- **Geprüft:** Syntax aller Skripte (`node --check`). Sampling- und Denkstufen-Logik mit Node für Qwen4 mit und ohne Denkphase, Werkzeug-Temperatur, eigene Werte der Übersetzung, App-Modus, andere Modelle und `xhigh` bei anderen Modellen. Die neue Absturz-Behandlung mit nachgebildetem Fenster und Dialog: erster Absturz lädt neu, zweiter fragt, Hänger mit Warten, Neu laden und Beenden, französische Texte, Einträge in `crash.log`. Die Seite „Projekte & Dateien“ in einem Browser mit der echten Oberfläche und echten Einstellungen, auch während einer gestreamten Antwort: kein Hänger, keine Fehler.
- **Nicht geprüft:** die Oberfläche in Electron mit der neuen Stufe und der neuen Auswahl, ob Strata `reasoning_effort: xhigh` annimmt, und die eigentliche Ursache des grauen Fensters (in einem Browser nicht nachstellbar; `crash.log` nennt sie beim nächsten Auftreten).

# Update: Version 1.0.94

Vorgängerversion: 1.0.93. Schwerpunkt: **KI-Console**. Du siehst alle Befehle, die die KI auf deinem Rechner ausführt, live und kannst eingreifen. Ausführliche Beschreibung: `docs/KI-CONSOLE.md` (Deutsch), `docs/KI-CONSOLE.en.md` (English), `docs/KI-CONSOLE.fr.md` (Français).

### Deutsch

#### Neu: KI-Console
- Neuer Knopf **„>_“** oben rechts neben dem Kontextbalken, Tastenkürzel **Strg+Umschalt+K**. Ein grüner Zähler zeigt, wie viele Befehle gerade laufen.
- Die Console zeigt live die Ausgabe aller Befehle der KI: `run_command` (PowerShell, cmd, unter Linux sh), `install_tool` und `sandbox` mit `action=exec`. Links stehen die Befehle mit Quelle (KI oder Du), Shell und Laufzeit, rechts Befehl, Arbeitsordner, verbleibendes Zeitlimit und Ausgabe. Bis zu 60 Einträge bleiben erhalten, auch wenn die Oberfläche neu lädt.
- **Eingreifen:** Stopp (mit allen Unterprozessen), Zeitlimit um 1 oder 10 Minuten verlängern, Text an das laufende Programm senden (stdin), „Eingabe schließen“ (Ende der Eingabe), Hinweis an die KI.
- **Hinweis an die KI:** Er wird an das Ergebnis des Befehls angehängt. Am Ende des Ergebnisses steht unter „Eingriff des Nutzers (KI-Console)“, was du getan hast: Anzahl der Eingaben (ohne deren Text, damit z. B. Passwörter nicht im Chat landen), Verlängerungen und deine Hinweise.
- **Eigene Befehle:** Sie laufen in PowerShell oder cmd im Workspace-Ordner des Chats (ohne Workspace: im Benutzerordner) mit 10 Minuten Zeitlimit. Die KI sieht das Ergebnis nicht.
- **„Eingabe offen halten“** (Standard: aus): Eingeschaltet bleibt die Eingabe neuer Befehle offen, und PowerShell läuft ohne `-NonInteractive`. So lassen sich `Read-Host` und Bestätigungsfragen in der Console beantworten. Ausgeschaltet bekommen Programme wie bisher sofort „Ende der Eingabe“ und hängen nicht.
- **„Automatisch öffnen“:** Die Console öffnet sich, sobald die KI einen Befehl startet.
- **Position:** schwebend (Standard), unten angedockt (zwischen Chat und Eingabefeld), rechts angedockt (zwischen Chat und Workspace-Panel) oder links angedockt (zwischen Chatliste und Chat). Angedockt lässt sich die Größe am Rand ziehen. Position, Größe und Offen-Zustand werden gespeichert.
- Sandbox-Befehle nehmen keine Eingabe an (`docker exec` ohne `-i`). Stopp und Hinweis an die KI gehen dort. Die Sandbox-Konsole bleibt unverändert.
- Unter **Einstellungen → Module** lässt sich die Console mit „KI-Console“ ausblenden.

#### Sprachen
- Alle neuen Texte auf Englisch und Französisch in `renderer/js/i18n-lex-v94.js`, Texte mit Zahlen als Muster (`I18N_PAT`).

#### Geänderte und neue Dateien
- Neu: `renderer/js/console.js`, `renderer/js/i18n-lex-v94.js`, `docs/KI-CONSOLE.md`, `docs/KI-CONSOLE.en.md`, `docs/KI-CONSOLE.fr.md`.
- Geändert: `main.js` (zentrale Liste `conHub`, `runProc` mit stdin-Leitung, verlängerbares Zeitlimit, Sandbox-Befehle in der Console, IPC `console:*`), `preload.js` (`api.console`), `renderer/index.html`, `renderer/js/app.js`, `renderer/js/modules.js`, `renderer/styles.css` (Console, Andocken, kürzerer Kontextbalken bei enger Leiste), `package.json`, `package-lock.json`.

#### Geprüft und nicht geprüft
- **Geprüft** in Electron 33 mit eigenem Datenordner, gesteuert über das DevTools-Protokoll: Antwort auf `[Console]::In.ReadLine()` und `Read-Host` über die Console, Hinweis an die KI im Ergebnis, Verlängern um 60 s, Stopp, Programme hängen bei ausgeschaltetem Schalter nicht, eigene Befehle, Liste nach Neuladen, alle vier Positionen, Ziehen am Rand, Wiederherstellen der angedockten Console nach Neuladen, Fehlerfall „Start fehlgeschlagen“. Übersetzungen: alle Texte der Console mit einem Skript gegen die Wörterbücher geprüft (Englisch und Französisch vollständig).
- **Nicht geprüft:** ein echter Chat, in dem ein Modell selbst Befehle startet, die Sandbox (kein Docker/Podman eingerichtet) und Linux.
- **Bekannt, nicht neu:** Auf der Werkzeugkarte im Chat fehlt manchmal das letzte Stück der Live-Ausgabe. Das fertige Ergebnis ist vollständig. Der Code dafür ist gegenüber 1.0.93 unverändert.

### English

#### New: AI console
- New **“>_”** button at the top right next to the context bar, shortcut **Ctrl+Shift+K**. A green counter shows how many commands are running.
- The console shows the live output of every AI command: `run_command` (PowerShell, cmd, sh on Linux), `install_tool` and `sandbox` with `action=exec`. On the left the commands with source (AI or You), shell and run time; on the right the command, working folder, remaining time limit and output. Up to 60 entries are kept, even when the interface reloads.
- **Intervene:** stop (with all child processes), extend the time limit by 1 or 10 minutes, send text to the running program (stdin), “Close input” (end of input), note to the AI.
- **Note to the AI:** it is appended to the command’s result. At the end of the result, “Eingriff des Nutzers (KI-Console)” lists what you did: number of inputs (without their text, so passwords do not end up in the chat), extensions and your notes.
- **Own commands:** they run in PowerShell or cmd in the chat’s workspace folder (without a workspace: in your user folder) with a 10-minute limit. The AI does not see the result.
- **“Keep input open”** (default: off): when on, new commands keep their input open and PowerShell runs without `-NonInteractive`, so `Read-Host` and confirmation prompts can be answered in the console. When off, programs get “end of input” immediately as before and do not hang.
- **“Open automatically”:** the console opens as soon as the AI starts a command.
- **Position:** floating (default), docked at the bottom (between chat and input), docked right (between chat and workspace panel) or docked left (between chat list and chat). When docked, drag the edge to resize. Position, size and open state are saved.
- Sandbox commands accept no input (`docker exec` without `-i`); stop and note to the AI work there. The sandbox console is unchanged.
- **Settings → Modules → “KI-Console”** hides the console.

#### Languages
- All new texts in English and French in `renderer/js/i18n-lex-v94.js`, texts with numbers as patterns (`I18N_PAT`).

#### Tested and not tested
- **Tested** in Electron 33 with a separate data folder via the DevTools protocol: answering `[Console]::In.ReadLine()` and `Read-Host` in the console, note to the AI in the result, extending by 60 s, stop, no hang with the switch off, own commands, list after reload, all four positions, resizing, restoring the docked console after reload, “start failed” error. Translations checked with a script against the dictionaries (English and French complete).
- **Not tested:** a real chat in which a model starts commands itself, the sandbox (no Docker/Podman set up) and Linux.

### Français

#### Nouveau : console IA
- Nouveau bouton **« >_ »** en haut à droite, à côté de la barre de contexte, raccourci **Ctrl+Maj+K**. Un compteur vert indique le nombre de commandes en cours.
- La console affiche en direct la sortie de toutes les commandes de l’IA : `run_command` (PowerShell, cmd, sh sous Linux), `install_tool` et `sandbox` avec `action=exec`. À gauche les commandes avec leur origine (IA ou Vous), le shell et la durée ; à droite la commande, le dossier de travail, le délai restant et la sortie. Jusqu’à 60 entrées sont conservées, même après un rechargement de l’interface.
- **Intervenir :** arrêter (avec tous les sous-processus), prolonger le délai d’1 ou 10 minutes, envoyer du texte au programme en cours (stdin), « Fermer l’entrée » (fin de l’entrée), remarque à l’IA.
- **Remarque à l’IA :** elle est ajoutée au résultat de la commande. À la fin du résultat, « Eingriff des Nutzers (KI-Console) » indique ce que vous avez fait : nombre d’entrées (sans leur texte, pour que les mots de passe n’apparaissent pas dans le chat), prolongations et vos remarques.
- **Commandes personnelles :** elles s’exécutent dans PowerShell ou cmd dans le dossier de l’espace de travail du chat (sans espace de travail : dans votre dossier utilisateur), délai 10 minutes. L’IA ne voit pas le résultat.
- **« Garder l’entrée ouverte »** (par défaut : désactivé) : activé, les nouvelles commandes gardent leur entrée ouverte et PowerShell s’exécute sans `-NonInteractive` ; `Read-Host` et les demandes de confirmation peuvent ainsi recevoir une réponse dans la console. Désactivé, les programmes reçoivent comme avant immédiatement « fin de l’entrée » et ne se bloquent pas.
- **« Ouvrir automatiquement » :** la console s’ouvre dès que l’IA lance une commande.
- **Position :** flottante (par défaut), ancrée en bas (entre le chat et la saisie), ancrée à droite (entre le chat et le panneau de l’espace de travail) ou ancrée à gauche (entre la liste des chats et le chat). Une fois ancrée, faites glisser le bord pour la redimensionner. Position, taille et état ouvert sont enregistrés.
- Les commandes sandbox n’acceptent pas d’entrée (`docker exec` sans `-i`) ; l’arrêt et la remarque à l’IA fonctionnent. La console sandbox reste inchangée.
- **Paramètres → Modules → « KI-Console »** masque la console.

#### Langues
- Tous les nouveaux textes en anglais et en français dans `renderer/js/i18n-lex-v94.js`, textes avec nombres sous forme de modèles (`I18N_PAT`).

#### Testé et non testé
- **Testé** dans Electron 33 avec un dossier de données séparé via le protocole DevTools : réponse à `[Console]::In.ReadLine()` et `Read-Host` dans la console, remarque à l’IA dans le résultat, prolongation de 60 s, arrêt, aucun blocage avec l’option désactivée, commandes personnelles, liste après rechargement, les quatre positions, redimensionnement, restauration de la console ancrée après rechargement, erreur « démarrage échoué ». Traductions vérifiées par script avec les dictionnaires (anglais et français complets).
- **Non testé :** un vrai chat où un modèle lance lui-même des commandes, la sandbox (Docker/Podman non installé) et Linux.
