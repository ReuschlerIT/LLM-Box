---
name: strata-audit-log
description: Tamper-proof audit log with Strata events and hash chain. Load for log, audit, traceability, db.events, verify_chain.
---

Goal: Log decisions, tool calls and changes of an agent in a tamper-proof way and verify the chain.

The event log is **append-only** and **hash-chained**: entries cannot be silently changed or deleted, tampering is detected.

1. Writing
```python
db.events.append("tool.call", {"tool": "suche", "args": {"q": "Strata"}, "ok": True})
db.events.append("entscheidung", {"was": "Branch gemerged", "grund": "Nutzer bestätigt"})
```
The return value contains `.sequence` (running number). Format: `append(ereignisart, nutzdaten_dict)`.

2. Reading
```python
db.events.len()                                  # count
ev = db.events.get(0)                            # first event
ev.event.event_type, ev.event.payload, ev.timestamp

for e in db.events.range(start=0):               # in order
    print(e.event.event_type, e.event.payload)

for e in db.events.range(0, reverse=True, limit=5):   # the newest 5, newest first
    ...
```

3. Verifying integrity
```python
assert db.events.verify_chain().valid            # True = chain unchanged
```
Check regularly, for example at startup and before reports.

4. Naming scheme for event types
`bereich.aktion`, lowercase: `tool.call`, `tool.error`, `memory.remember`, `branch.merge`, `user.approval`, `file.write`.

5. What belongs in the log
a) Every tool call with name, **shortened** arguments and result (ok/error code).
b) Every change to files or database (what, where, branch).
c) Every **approval** by the user verbatim ("yes, do that") with reference to the action.
d) Every error with `e.code` (see `strata-errors`).

6. What must not go in
Passwords, keys, complete personal data. The log is immutable: **what is in stays in.** Shorten sensitive content first or replace it with an ID.

7. Helper function
```python
import functools
def protokolliert(db, name):
    def deko(fn):
        @functools.wraps(fn)
        def inner(*a, **k):
            try:
                r = fn(*a, **k)
                db.events.append(f"tool.{name}", {"ok": True})
                return r
            except Exception as e:
                db.events.append(f"tool.{name}", {"ok": False, "fehler": getattr(e, "code", type(e).__name__)})
                raise
        return inner
    return deko
```

8. Limits
- Events are **not** carried over on branch merges. Always write the log in the target branch (`default`), not in the experiment branch, otherwise it is missing after the merge.
- An event cannot be corrected. Correction = new event `korrektur` referring to `sequence`.

Wrap-up: Give the number of entries and the result of verify_chain(). Write nothing sensitive to the log.
