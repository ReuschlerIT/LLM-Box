---
name: wsl-basics
description: Run Linux commands via WSL: checking, scripts, paths, permissions, memory. Load when WSL, Ubuntu, bash or Linux is needed.
---

Goal: Run Linux commands via WSL (Windows Subsystem for Linux) reliably from run_command.

1. Checking
a) run_command (cmd): set WSL_UTF8=1&& wsl -l -v
   This lists distributions and version. Without WSL_UTF8=1 the output is UTF-16: the letters appear with gaps.
   You need a distribution (e.g. Ubuntu) with VERSION 2. If it is missing: "wsl --install -d Ubuntu" needs administrator rights and usually a restart. The user does that themselves, you only explain. Afterwards they have to open Ubuntu once and create a user name and password.
b) Function test: wsl -e bash -c "uname -a; whoami; pwd". You pick a specific distribution with -d Ubuntu.

2. Running commands (rules because of run_command)
- There is no keyboard input. sudo asks for the password and hangs. Use root instead: wsl -u root -e bash -c "apt-get update". Everything non-interactive: DEBIAN_FRONTEND=noninteractive, apt-get install -y, curl -fsSL, unzip -q.
- Nested quotation marks (cmd, wsl, bash) easily go wrong. For more than one simple command: write a script with write_file (e.g. wsl-setup.sh). First line after the shebang: set -euo pipefail. Before each section an echo "== Step: ...". Then: wsl -e bash ./wsl-setup.sh
- That also saves approvals: wsl and bash cannot be allowed permanently as a program, every call needs the user's approval. So bundle steps in a script.
- Line endings: a script file with CRLF ends in "bad interpreter: /bin/bash^M". Fix: wsl -e sed -i "s/\r$//" wsl-setup.sh
- The working folder is taken along: the workspace appears in WSL as /mnt/c/Users/.... Convert paths: wsl wslpath -a "C:\Path" (to Linux), wsl wslpath -w /home/NAME/file (to Windows).
- Environment variables from Windows do not come along. Set them in the script (export ...). Permanent ones belong in ~/.profile (bash -l reads it; ~/.bashrc is usually skipped in non-interactive shells).
- Long tasks: set the timeout in run_command high (e.g. 900), redirect the output to a file (> build.log 2>&1) and read the end with read_file.

3. Files and speed
- The Linux file system (/home/NAME/...) is fast. /mnt/c/... is much slower and has no Linux permissions (chmod +x does not work properly there). For many small files (npm, Gradle, git) work in the Linux home and copy only results back into the workspace: cp file /mnt/c/... or rsync -a --exclude node_modules --exclude build source/ target/
- read_file reaches only the workspace. If something is in the Linux home, copy it there first.
- WSL can call Windows programs (e.g. adb.exe, explorer.exe). That is how you connect both sides.

4. Resources
- "Killed", Gradle or Node aborts: not enough memory. Check: wsl -e bash -c "free -h; df -h ~". Remedy: file %UserProfile%\.wslconfig with
  [wsl2]
  memory=8GB
  swap=8GB
  Afterwards the user has to run "wsl --shutdown" themselves. You do not do that (in autonomous mode it is blocked): tell them what to do.
- apt or curl fail: first wsl -e bash -c "ping -c1 1.1.1.1; cat /etc/resolv.conf". With a VPN it is often a DNS problem. Do not rebuild system files, inform the user.
- Server in WSL, call from Windows: localhost is usually passed through. Otherwise take the IP from wsl hostname -I.

Wrap-up: Give distribution and WSL version, where the files are (Linux and Windows path) and which commands you ran.
