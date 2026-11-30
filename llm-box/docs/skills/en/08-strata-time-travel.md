---
name: strata-time-travel
description: Read old Strata data states (as_of) and restore them. Load for old state, history, rollback, restore, at point in time X.
---

Goal: Read earlier states of a Strata database and restore them if needed.

Every write returns a **receipt**. From it you read earlier states. There are **two clocks** that must not be confused.

1. Clock 1: logical commit counter
`receipt.commit.version` and `receipt.commit.timestamp` are **the same small counter** (not a date!).
```python
r1 = db.kv.put("k", "v1")
db.kv.put("k", "v2")
db.kv.get("k", as_of=r1.commit.version)    # b'v1'
```
Works with every read command (`kv.get`, `json.get`, ...).

2. Clock 2: real time
```python
r1.commit.committed_at                     # UTC microseconds or None
stratadb.to_datetime(r1.commit.committed_at)   # date with time zone; .astimezone() for local time
db.kv.get("k", as_of_time=r1.commit.committed_at)   # read "at this point in time"
```
`as_of_time` accepts the microsecond number or a date with a time zone.

3. Pitfalls
- **`as_of_time` does not clamp.** A point in time outside the history (even `datetime.now()`, which lies after the last commit) raises `HistoryUnavailableError`. For the latest state **omit** both parameters.
- `committed_at` is `None` for commits from versions before 1.2.1. Then use only `as_of`.
- `as_of` expects the **logical value**, not microseconds.
- Remember the point in time: for later look-backs, store the `receipt.commit.version` in a document (`json.set("meta:release-1", {"version": ...})`).

4. Restoring an old state
Reading alone changes nothing. To restore:
```python
# Option 1: write the value back
alt = db.kv.get("k", as_of=r1.commit.version)
db.kv.put("k", alt)

# Option 2: open the whole state as a branch, check and merge
db.branches.fork_at_version("default", "wiederherstellung", r1.commit.version)
# then diff and merge as in strata-branch-sandbox
```
Option 2 is safer for many changes. Remember: events and graphs are not merged.

5. Showing changes between two states
```python
vorher = db.json.get("user:1", as_of=v_alt)
jetzt  = db.json.get("user:1")
print(vorher, "->", jetzt)
```
For larger comparisons: fork from the past, then `db.branches.diff("default", "wiederherstellung")`.

6. Events by time
The timestamp of an event (`ev.timestamp`) is its **occurrence time**, a different axis than `committed_at`. For details read `stratadb.agents_guide()`.

Wrap-up: Say which state was read (version or point in time) and whether something was restored or only read.
