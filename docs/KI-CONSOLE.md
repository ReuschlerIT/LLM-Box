# KI-Console (ab Version 1.0.94)

Deutsch · [English](KI-CONSOLE.en.md) · [Français](KI-CONSOLE.fr.md)

Der Knopf **„>_“** oben rechts (neben dem Kontextbalken) öffnet die KI-Console. Tastenkürzel: **Strg+Umschalt+K**.
Ein grüner Zähler am Knopf zeigt, wie viele Befehle gerade laufen.

## Was die Console zeigt

Alle Befehle, die die KI auf diesem Rechner startet, live mit Ausgabe:

- `run_command` in **PowerShell** und **cmd** (unter Linux `sh`)
- `install_tool` (winget, choco, pip, npm …)
- `sandbox` mit `action=exec` (Container)
- deine eigenen Befehle aus der Console

Links steht die Liste (neueste oben, mit Quelle **KI** oder **Du**, Shell und Laufzeit), rechts der gewählte Befehl mit Arbeitsordner,
Zeitlimit und Ausgabe. Die Console behält bis zu 60 Einträge, auch wenn das Fenster neu geladen wird.

## Eingreifen

| Knopf / Feld | Wirkung |
|---|---|
| **Stopp** | Beendet den Befehl samt Unterprozessen. Die KI erfährt „Vom Nutzer abgebrochen“. |
| **+1 min / +10 min** | Verlängert das Zeitlimit des laufenden Befehls. |
| **Eingabe an das laufende Programm** | Sendet Text plus Zeilenumbruch an das Programm (stdin), z. B. „j“ für eine Rückfrage oder eine Antwort auf `Read-Host`. |
| **Eingabe schließen** | Sendet „Ende der Eingabe“ (wie Strg+Z / Strg+D). |
| **Hinweis an die KI** | Wird an das Ergebnis des Befehls angehängt. Die KI liest ihn zusammen mit der Ausgabe, sobald der Befehl fertig ist. |
| **Eigenen Befehl ausführen** | Läuft mit deinen Rechten im Workspace-Ordner des Chats (ohne Workspace: im Benutzerordner), Zeitlimit 10 Minuten. Die KI sieht das Ergebnis nicht. |

Was du eingreifst, steht am Ende des Ergebnisses für die KI unter „Eingriff des Nutzers (KI-Console)“: Anzahl der Eingaben
(ohne deren Text, damit z. B. Passwörter nicht im Chat landen), Verlängerungen und deine Hinweise.

## „Eingabe offen halten“

Standard ist **aus**: Programme bekommen wie bisher sofort „Ende der Eingabe“ und hängen nicht, wenn sie etwas fragen.

Eingeschaltet bleibt die Eingabe **neuer** Befehle offen. PowerShell läuft dann ohne `-NonInteractive`, damit auch
`Read-Host` und Bestätigungsfragen über die Console beantwortet werden können. Ein Programm, das auf Eingabe wartet, wartet
dann wirklich: bis du antwortest, „Eingabe schließen“ drückst oder das Zeitlimit greift. Der Schalter gilt ab dem nächsten
Befehl, nicht für schon laufende.

Sandbox-Befehle nehmen keine Eingabe an (`docker exec` läuft ohne `-i`). Stopp und Hinweis an die KI gehen dort.
Für die Sandbox gibt es weiterhin die eigene Sandbox-Konsole.

## Position: schwebend oder angedockt

Die Auswahl im Kopf der Console legt fest, wo sie erscheint:

| Position | Wo |
|---|---|
| **Schwebend** (Standard) | eigenes Fenster unten rechts über der Oberfläche, Knopf „Größer / kleiner“ |
| **Unten andocken** | zwischen Chatverlauf und Eingabefeld, der Chat wird entsprechend kürzer |
| **Rechts andocken** | eigene Spalte zwischen Chat und Workspace-Panel |
| **Links andocken** | eigene Spalte zwischen Chatliste und Chat |

Angedockt lässt sich die Größe am Rand ziehen (unten: Oberkante, rechts: linke Kante, links: rechte Kante). Position, Größe
und ob die angedockte Console offen war, werden gespeichert (`console.dock`, `console.h`, `console.w`, `console.open`) und beim
nächsten Start wiederhergestellt. Bei kleinen Fenstern wird eine seitlich angedockte Console schmaler, damit der Chat Platz behält.

## Weitere Optionen

- **Automatisch öffnen**: Die Console öffnet sich, sobald die KI einen Befehl startet.
- **Erledigte entfernen** räumt die Liste auf, laufende Befehle bleiben.
- Unter Einstellungen → Module lässt sich die Console mit „KI-Console“ ausblenden.

## Technik

`main.js` meldet jeden Prozess in `conHub` an und sendet `console:event` (`start`, `data`, `echo`, `update`, `end`).
Der Renderer (`renderer/js/console.js`) steuert über `console:input`, `console:eof`, `console:kill`, `console:extend`,
`console:note`, `console:run`, `console:clear` und `console:keepInput`.
