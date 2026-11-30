---
name: daten-vorbereiten
description: Daten für Feinabstimmung, RAG oder Tests bereinigen, formatieren, aufteilen. Laden bei Datensatz, JSONL, Training, Chunking.
---

Ziel: Daten für Feinabstimmung, Wissenssammlung (RAG) oder Tests sauber, nachvollziehbar und rechtlich unbedenklich aufbereiten.

1. Klären (ask_user, falls offen): Wofür sind die Daten (Feinabstimmung, RAG, Test)? Welche Sprache, welche Menge, woher kommen sie?
   Rechte: Halte Herkunft und Lizenz jeder Quelle in DATEN.md fest. Verwende keine Daten, deren Nutzung unklar ist. Personenbezogene Daten (Namen, E-Mail, Telefon, Adressen, Kundendaten) nur mit ausdrücklicher Zustimmung; sonst vorher entfernen oder durch Platzhalter ersetzen.

2. Rohdaten nie überschreiben. Ordner: raw/ (unverändert), work/ (bereinigt), final/ (Ergebnis). Jeder Schritt ist ein Skript, das du erneut ausführen kannst, kein Handeln von Hand.

3. Erst ansehen, dann ändern. Anzahl, Felder oder Spalten, Beispiele, Längenverteilung, leere und doppelte Zeilen. Bei großen Dateien nur Ausschnitte (pandas mit nrows, head, jq); lade nie eine große Datei komplett in den Chat.

4. Bereinigen. Prüfe Reihenfolge und zähle bei jeder Regel, wie viele Einträge sie entfernt oder ändert (Protokoll in bereinigung.log):
   - Kodierung UTF-8. Steht "Ã¤" statt "ä", wurde falsch gelesen: neu einlesen (utf-8 oder cp1252).
   - überflüssige Leerzeichen, HTML-Reste, Steuerzeichen,
   - exakte und fast gleiche Duplikate,
   - zu kurze oder zu lange Einträge, falsche Sprache, kaputte Zeilen.

5. Formate
   - Chat-Feinabstimmung, JSONL (eine Zeile je Beispiel): {"messages":[{"role":"system","content":"..."},{"role":"user","content":"..."},{"role":"assistant","content":"..."}]}. Das genaue Schema des Trainingswerkzeugs (z. B. TRL, Unsloth, Axolotl, ein Cloud-Dienst) steht in dessen Doku: Rollen und Feldnamen unterscheiden sich. Hole sie mit web_search/fetch_url, rate nicht.
   - RAG: Teile Dokumente in Abschnitte von etwa 500 bis 1000 Zeichen mit etwa 100 Zeichen Überlappung (Startwert, nach Embedding-Modell und Inhalt prüfen), an Überschriften und Absätzen. Speichern und suchen in Strata: Skill strata-rag-vectors. Nie mitten im Satz oder Codeblock trennen. Je Abschnitt Quelle und Position als Metadaten behalten, damit Antworten belegbar sind.
   - Test und Auswertung: Eingabe plus erwartetes Ergebnis (Skill prompt-testen).

6. Aufteilen. Training, Validierung und Test z. B. 80/10/10, zufällig mit festem Seed. Beinahe-Duplikate und Beispiele aus demselben Dokument gehören in dieselbe Gruppe, sonst wirkt das Modell besser, als es ist (Datenleck). Die Testdaten werden nie zum Verbessern benutzt.

7. Qualität prüfen. Lies 20 zufällige Beispiele selbst: Fehler, Widersprüche, unerwünschter Stil, falsche Antworten? Zähle die Verteilung von Themen oder Klassen: Ist eine Klasse winzig oder dominant? Von Modellen erzeugte (synthetische) Daten kennzeichnen und stichprobenartig prüfen. Stimmen die Antworten nicht, sind die Daten das Problem, nicht das Training.

8. Ablegen. final/ als JSONL (oder CSV, Parquet). In DATEN.md: Anzahl, Datum, Prüfsumme (sha256), Skriptname, Quellen mit Lizenz. Große Dateien nicht ins Git (.gitignore oder Git LFS). Skill git-arbeiten.

9. Klein anfangen. Schicke erst 100 Beispiele durch die gesamte Kette (Training oder Import), prüfe das Ergebnis und skaliere dann. Python-Umgebung: Skill python-umgebung.

Abschluss: Nenne Anzahl vor und nach der Bereinigung, die Aufteilung, Auffälligkeiten und offene Rechtefragen.
