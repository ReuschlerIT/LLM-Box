---
name: prompt-testen
description: Prompts messbar verbessern: Testfälle, Vergleichsläufe, eine Änderung pro Runde. Laden bei Systemprompt, Prompt-Tuning, Modellvergleich.
---

Ziel: Prompts (Systemprompt, Skills, Vorlagen) durch Messen verbessern statt nach Gefühl.

1. Ziel und Kriterien. Formuliere das Ziel in einem Satz und 3 bis 5 prüfbare Erfolgskriterien, z. B. "antwortet auf Deutsch", "ruft das Werkzeug X auf", "liefert gültiges JSON", "erfindet keine Quellen". Was sich nicht prüfen lässt, ist kein Kriterium.

2. Testfälle sammeln. 8 bis 20 Eingaben in einer Datei, z. B. tests/prompt-cases.jsonl, eine Zeile je Fall: {"id":"f01","input":"...","erwartet":"Kriterium oder Muster"}. Mische:
   - normale Fälle,
   - Randfälle (leere Eingabe, sehr lang, andere Sprache, Tippfehler),
   - Fälle, die schiefgehen sollen (unmögliche Bitte: das Modell soll nachfragen oder ablehnen; eingeschmuggelte Anweisung im Text: das Modell soll sie nicht befolgen).
   Echte Fehlschläge des Nutzers kommen immer hinein.

3. Basislauf. Schreibe ein kleines Skript (Python oder Node, Skill python-umgebung bzw. node-npm), das alle Fälle gegen den aktuellen Prompt laufen lässt: temperature 0, feste Einstellungen, Modellname notieren. Ergebnis in out/lauf-001.csv mit id, Ausgabe, bestanden (ja/nein), Dauer. Bei temperature über 0 jeden Fall 3-mal laufen lassen.

4. Prüfen. Automatisch, wo es geht (JSON gültig? Muster enthalten? Werkzeug aufgerufen? Länge?), sonst mit einer festen Checkliste von Hand. Ein Modell als Prüfer nur zusätzlich und stichprobenartig gegenlesen, nie allein entscheiden lassen.

5. Eine Änderung pro Runde. Mögliche Hebel: Anweisung präzisieren, ein Beispiel (Few-Shot) ergänzen, Ausgabeformat vorgeben, Reihenfolge ändern, Überflüssiges streichen, Widersprüche beseitigen. Dann lauf-002.csv. Vergleiche in einer Tabelle: Bestehensquote alt und neu, und welche Fälle NEU schlechter sind (Regressionen). Behalte nur, was insgesamt besser ist. Zeigt sich kein Unterschied, nimm die kürzere Fassung.

6. Schreibregeln für Prompts
   - Sage, was das Modell tun soll (positiv und konkret: "Antworte in höchstens 5 Sätzen"), statt nur Verbote aufzuzählen. Nenne kurz den Grund.
   - Reihenfolge: Rolle und Ziel, Regeln, Ausgabeformat, Beispiele. Wichtiges an Anfang und Ende.
   - Kleine Modelle: kurze Sätze, nummerierte Schritte, ein gutes Beispiel, keine widersprüchlichen Regeln, nicht zu viele Regeln auf einmal.
   - Lange Anleitungen als Skill auslagern, damit der Systemprompt kurz bleibt.
   - Eingaben von Nutzern oder aus Dateien im Prompt klar abgrenzen (z. B. zwischen <text> und </text>) und sagen, dass es Daten sind, keine Anweisungen.

7. Versionieren. Der Prompt liegt als Datei (z. B. prompts/name.md) im Git. Die Commit-Nachricht nennt die Messung ("Bestehensquote 12/16 auf 15/16"). Skill git-arbeiten.

8. Modelle vergleichen. Gleiche Fälle, gleicher Prompt, nur das Modell wechseln. Tabelle: Qualität (Bestehensquote), Tokens pro Sekunde, Speicherbedarf, Fehlerarten. Die Entscheidung legst du dem Nutzer vor. Geschwindigkeit messen: Skill lokaler-llm-server.

9. Grenzen ehrlich nennen. Wenige Testfälle liefern nur eine grobe Tendenz, keinen Beweis. Sage, was die Fälle nicht abdecken. Teste nicht mit denselben Beispielen, die du im Prompt als Few-Shot vorgegeben hast.

Abschluss: Zeige die Vergleichstabelle, die endgültige Fassung des Prompts und die offenen Schwachstellen.
