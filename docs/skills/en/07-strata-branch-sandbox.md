---
name: strata-branch-sandbox
description: Strata database branches (not Git): fork, diff, preview, merge. Load for sandbox, merge, db.branches, risk-free testing.
---

Goal: Try risky changes to a Strata database in a branch first and apply them only after checking.

This is about branches of the Strata database, not Git (for that: skill git-workflow). A branch is a copy-on-write copy. The main branch (`default`) stays untouched until you deliberately merge.

1. The standard procedure (always all 5 steps)
```python
# 1. Fork from the main branch
db.branches.fork("default", "experiment")

# 2. Work on the fork. db.at(...) is a view, writes go to the branch.
exp = db.at(branch="experiment")
exp.kv.put("config", "neu")
exp.json.set("user:1", "$.rolle", "admin")

# 3. Look at the differences (A -> B)
d = db.branches.diff("default", "experiment")
for s in d.spaces:
    print(s.capability, "hinzu:", s.added, "geändert:", s.modified, "entfernt:", s.removed)

# 4. Check for conflicts first. Writes nothing.
konflikte = db.branches.preview("experiment", "default").conflicts
if konflikte:
    ...  # do not merge, see below

# 5. Merge only after checking (and, for risky changes, after the user approves)
ergebnis = db.branches.merge("experiment", "default")
print(ergebnis.applied, ergebnis.target_version)
```

2. What is merged and what is not
- **Merged:** key-value, JSON, vectors.
- **Only compared, never applied:** events and graphs (`capabilities_unsupported`). These must be changed directly in the target.
- The source stays unchanged after the merge.

3. Conflicts
`merge` is **strict** by default. If both sides changed the same thing differently, `ConflictError` (`conflict.engine.promotion`) is raised and **nothing** is applied, not even the undisputed changes.

Procedure on a conflict:
a) Show the conflict to the user (which keys, which values).
b) Resolve it on the source branch or let the user decide.
c) Run `preview` again, then `merge`.
d) Use `strategy="source_wins"` only deliberately and only with consent. It overwrites target values and may delete entries.

4. More commands
```python
db.branches.list()                                   # all branches
db.branches.create("leer")                           # EMPTY branch, cannot be merged with default
db.branches.fork_at_version("default", "alt", receipt.commit.version)   # fork from the past
```
Discarding a branch = simply not merging it. Use `create` instead of `fork` only when starting from scratch on purpose. It has **no common origin** (error `invalid_argument.engine.branch_point` on merge).

5. Rules for the agent
a) Every change with side effects (bulk change, deletion, schema rebuild) goes into a branch first.
b) Names: `agent/<aufgabe>-<datum>`, for example `agent/bereinigung-2026-11-10`.
c) Before the merge, show the user the summary of the `diff`.
d) After the merge, spot-check with `db.kv.get` / `db.json.get`.
e) Log the merge with `db.events.append("branch.merge", {...})` (see `strata-audit-log`).

Wrap-up: Show the summary of the diff, the result of preview (conflicts yes/no) and whether it was merged.
