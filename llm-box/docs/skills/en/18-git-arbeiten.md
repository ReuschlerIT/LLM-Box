---
name: git-workflow
description: Use Git: clone a repo, commit, branch, pull/push, resolve conflicts. Load for any task with git, GitHub, clone or push.
---

Goal: Use Git safely and traceably, without losing work and without publishing secrets.

1. Basic rules
- Check with check_tool (name: git) whether Git is there. If not: install_tool (winget, package Git.Git), then check again.
- run_command has no keyboard input. If Git asks for a user name, password or "yes/no", the command hangs. Before network commands set GIT_TERMINAL_PROMPT=0 (cmd: set GIT_TERMINAL_PROMPT=0&& git fetch; PowerShell: $env:GIT_TERMINAL_PROMPT='0'; git fetch) and a time limit (timeout 120). If a sign-in window opens, the user has to operate it: do not wait forever.
- Never write passwords, tokens or keys into commands or files. Access goes through the Git Credential Manager (sign-in in the browser), an SSH key, or a token the user stores themselves.
- Before every change: git status --short --branch. Before every commit read git diff --staged.

2. Cloning
a) If address or target folder are missing, ask with ask_user (e.g. https://github.com/NAME/REPO.git).
b) git clone URL foldername. Clone into a subfolder, not into the workspace root, if files are already there. Only for huge repos and if the history does not matter: --depth 1.
c) Afterwards: git -C foldername log --oneline -5, list_files, read the README.
d) "Authentication failed" or "could not read Username": access is missing. Do not guess. Ask the user to run "git clone ..." once in a terminal themselves (browser sign-in) or to set up an SSH key/token.

3. Recording a change (commit)
a) git switch -c feature/short-name. One branch of its own per task, do not work directly on main.
b) Stage selectively: git add path/file. Not blindly git add -A, otherwise .env, node_modules, build folders or large files end up in the commit. Check .gitignore (node_modules/, dist/, .venv/, __pycache__/, .env).
c) Read git diff --staged. If it contains a key, token or password: do not commit, load skill secrets-security.
d) git commit -m "Short description in the imperative" (one line, at most about 70 characters: what and why). One logical change per commit.
e) "Author identity unknown": ask the user for name and e-mail, then set them only for this repo: git config user.name "..." and git config user.email "..." (without --global).

4. Uploading (push)
- git push publishes work. Only at the explicit request of the user. Show beforehand: git log origin/BRANCH..HEAD --oneline.
- First push of a new branch: git push -u origin branchname.
- Rejected ("rejected", "non-fast-forward"): first git pull --rebase, resolve conflicts, then push again. Never --force. If it is really necessary, only --force-with-lease and only with explicit consent.
- In autonomous mode the app blocks git push. Do not work around it (do not rewrite it, do not use a script). Write "manual action required" and give the user the exact command.

5. Updating and conflicts
a) git fetch, then git status -sb: shows "ahead/behind" as soon as the branch has an upstream (after git push -u). For a new branch without an upstream: git log HEAD..origin/main --oneline lists what is new on main.
b) git pull --rebase. With uncommitted changes first git stash push -m "reason", afterwards git stash pop.
c) Conflict: git status shows "both modified". Open the file with read_file and look for <<<<<<<, ======= and >>>>>>>. Decide per spot what stays (when in doubt ask_user). Remove ALL markers with edit_file, then git add file and git rebase --continue (for merge: git commit). Afterwards check that the code still runs.
d) Lost? git rebase --abort or git merge --abort restores the old state.

6. Only with explicit consent
These commands: git reset --hard, git clean -fd, git checkout -- ., git push --force, git branch -D, rewriting history. They destroy work. Safer: git stash, a backup branch (git branch backup-DATE) or git restore --staged file.

7. Useful
- History: git log --oneline --graph -15. Changes of a file: git log -p -3 -- file. Attribute a line: git blame -L 10,20 file.
- Do not commit files over 50 MB (GitHub rejects over 100 MB): Git LFS or keep them outside the repo.
- Windows: the warning "LF will be replaced by CRLF" is harmless. Scripts that run in WSL/Linux need LF: in .gitattributes "*.sh text eol=lf".
- Branches of a Strata database (fork, merge in stratadb) are not Git: for those use skill strata-branch-sandbox.
- Repo has no remote? Check git remote -v; add one: git remote add origin URL.

Wrap-up: Give the branch, the latest commits (git log --oneline -3) and whether it was pushed.
