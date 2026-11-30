---
name: strata-errors
description: Handle Strata errors: codes, .hint, try/except. Load for stratadb exceptions, ConflictError, NotFoundError, conflict.engine.promotion.
---

Goal: Recognise Strata errors by .code and .hint, handle them properly and write robust try/except code.

All domain errors are subclasses of `stratadb.errors.StrataError`. **Always check `.code`, never the message text.** The `.hint` says what to do.

```python
from stratadb import errors
try:
    db.at(branch="ghost").kv.get("k")
except errors.NotFoundError as e:
    print(e.code)   # not_found.engine.branch
    print(e.hint)   # concrete instruction on what to do
except errors.StrataError as e:
    print(e.code, e.hint)
```

Reading without a hit is **not** an error, but `None`.

1. The most common codes and what to do
- `invalid_argument.cli.no_database`: `open()` without a target → Solution: give a path, set `STRATA_DB` or use `cache=True`
- `conflict.engine.promotion`: strict merge: both branches changed the same thing differently. **Nothing was applied** → Solution: first read `preview(...).conflicts`, resolve the conflict on the source branch, try again. Use `strategy="source_wins"` only deliberately
- `invalid_argument.engine.branch_point`: a branch made with `create()` has no common origin → Solution: use `fork` instead of `create`
- `not_found.engine.branch`: branch does not exist → Solution: check `db.branches.list()`
- `inference.missing_api_key`: cloud model without a key → Solution: set `OPENAI_API_KEY` (or the provider variable). Not a bug, just setup. If the key reached the config only after `open()`: reopen
- `inference.provider_unavailable`: server not reachable → Solution: is the model server running? Check `OPENAI_BASE_URL`
- `failed_precondition.engine.writer_lock`: second exclusive open (`ipc="off"`) → Solution: close the owner or use `ipc="host"` (default)
- `unavailable.executor.ipc_transport`: the owner handle was closed → Solution: reopen the database (it becomes the new owner)
- `unavailable.engine.persistence`: database was upgraded by a newer version → Solution: bring all readers to the same stratadb version
- `history_unavailable.engine.persistence_history`: `as_of_time` outside the history (even "now" counts!) → Solution: omit both time parameters for the latest state
- `failed_precondition.sdk.handle_closed`: call after `db.close()` → Solution: do not use the handle after closing
- `failed_precondition.engine.embedding_model_missing`: `text=` on a vector collection without a model → Solution: set `embedding_model` or pass ready-made vectors
- `failed_precondition.engine.*_not_empty`: deleting a non-empty graph/collection → Solution: with `force=True`, only after asking the user
- `unsupported.sdk.state_removed`: `db.state` used → Solution: `db.kv` or `db.json`

2. Retry or not?
- **Retryable:** `unavailable.*` (transport), after reopening.
- **Never retry blindly:** `conflict.*`. Resolve the cause first.
- For an error, read the `retryable` hint in `.hint`.

3. View all codes
```python
errors.catalog()      # the codes raised by the SDK itself
```
The engine codes are published by the CLI with `strata agents errors`.

4. Rule for your own code
a) Catch the specific class first (`ConflictError`, `NotFoundError`), the general `StrataError` last.
b) Log `.code` and `.hint` (see `strata-audit-log`).
c) Never `except Exception: pass`. A swallowed merge conflict means data silently does not transfer.

Wrap-up: For every error give the code (.code), the cause and the required step from .hint.
