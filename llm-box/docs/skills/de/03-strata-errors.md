---
name: strata-errors
description: Strata-Fehler behandeln: Codes, .hint, try/except. Laden bei stratadb-Exception, ConflictError, NotFoundError, conflict.engine.promotion.
---

Ziel: Strata-Fehler anhand von .code und .hint erkennen, richtig behandeln und robusten try/except-Code schreiben.

Alle fachlichen Fehler sind `stratadb.errors.StrataError`-Unterklassen. **Immer auf `.code` prüfen, nie auf den Nachrichtentext.** Das `.hint` sagt, was zu tun ist.

```python
from stratadb import errors
try:
    db.at(branch="ghost").kv.get("k")
except errors.NotFoundError as e:
    print(e.code)   # not_found.engine.branch
    print(e.hint)   # konkrete Handlungsanweisung
except errors.StrataError as e:
    print(e.code, e.hint)
```

Lesen ohne Treffer ist **kein** Fehler, sondern `None`.

1. Die häufigsten Codes und was zu tun ist
- `invalid_argument.cli.no_database`: `open()` ohne Ziel → Lösung: Pfad angeben, `STRATA_DB` setzen oder `cache=True`
- `conflict.engine.promotion`: Strikter Merge: beide Branches haben dieselbe Sache verschieden geändert. **Es wurde nichts übernommen** → Lösung: Erst `preview(...).conflicts` lesen, Konflikt auf dem Quell-Branch lösen, erneut versuchen. Nur bewusst `strategy="source_wins"`
- `invalid_argument.engine.branch_point`: Branch mit `create()` hat keine gemeinsame Herkunft → Lösung: `fork` statt `create` benutzen
- `not_found.engine.branch`: Branch existiert nicht → Lösung: `db.branches.list()` prüfen
- `inference.missing_api_key`: Cloud-Modell ohne Schlüssel → Lösung: `OPENAI_API_KEY` (oder Anbieter-Variable) setzen. Kein Bug, nur Einrichtung. Wenn der Schlüssel erst nach `open()` in die Config kam: neu öffnen
- `inference.provider_unavailable`: Server nicht erreichbar → Lösung: Läuft der Modellserver? `OPENAI_BASE_URL` prüfen
- `failed_precondition.engine.writer_lock`: Zweite exklusive Öffnung (`ipc="off"`) → Lösung: Besitzer schließen oder `ipc="host"` (Standard) nutzen
- `unavailable.executor.ipc_transport`: Besitzer-Handle wurde geschlossen → Lösung: Datenbank neu öffnen (wird neuer Besitzer)
- `unavailable.engine.persistence`: Datenbank wurde von neuerer Version aktualisiert → Lösung: Alle Leser auf dieselbe stratadb-Version bringen
- `history_unavailable.engine.persistence_history`: `as_of_time` außerhalb der Historie (auch "jetzt" zählt!) → Lösung: Beide Zeit-Parameter weglassen für den neuesten Stand
- `failed_precondition.sdk.handle_closed`: Aufruf nach `db.close()` → Lösung: Handle nicht nach dem Schließen benutzen
- `failed_precondition.engine.embedding_model_missing`: `text=` bei Vektor-Collection ohne Modell → Lösung: `embedding_model` setzen oder fertige Vektoren übergeben
- `failed_precondition.engine.*_not_empty`: Löschen von nicht-leerem Graph/Collection → Lösung: Mit `force=True`, nur nach Rückfrage
- `unsupported.sdk.state_removed`: `db.state` benutzt → Lösung: `db.kv` oder `db.json`

2. Wiederholen oder nicht?
- **Wiederholbar:** `unavailable.*` (Transport), nach Neuöffnen.
- **Nie blind wiederholen:** `conflict.*`. Erst Ursache lösen.
- Beim Fehler `retryable`-Hinweis im `.hint` lesen.

3. Alle Codes ansehen
```python
errors.catalog()      # die vom SDK selbst geworfenen Codes
```
Die Engine-Codes veröffentlicht die CLI mit `strata agents errors`.

4. Regel für eigenen Code
a) Spezifische Klasse zuerst fangen (`ConflictError`, `NotFoundError`), allgemeine `StrataError` zuletzt.
b) `.code` und `.hint` protokollieren (siehe `strata-audit-log`).
c) Nie `except Exception: pass`. Ein verschluckter Merge-Konflikt heißt: Daten gehen unbemerkt nicht über.

Abschluss: Nenne für jeden Fehler den Code (.code), die Ursache und den nötigen Schritt aus .hint.
