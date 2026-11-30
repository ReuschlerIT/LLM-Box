---
name: node-npm
description: Install, start, test, build Node.js projects (npm, Electron). Load for Node, npm, package.json, Electron, a JavaScript project.
---

Goal: Install, start, check and build Node.js projects (including Electron apps) reproducibly.

1. Check. check_tool for node and npm. If Node is missing: install_tool with winget, package OpenJS.NodeJS.LTS (always the LTS version, not "Current").

2. Read the project, do not guess. Open package.json (scripts, dependencies, engines). The lock file reveals the package manager: package-lock.json = npm, yarn.lock = yarn, pnpm-lock.yaml = pnpm. Use exactly that one. Search the README or manual (search_text) for the start instructions.

3. Install dependencies. npm ci sticks exactly to the lock file (clean, fast, needs package-lock.json). Otherwise npm install. New packages: npm install package (runtime) or npm install -D package (development only). The lock file belongs in the commit. Before adding, check whether the package is really needed and maintained, and spell the name exactly (typo-squatting packages are a known trap).

4. Start, test, build: only via the scripts from package.json (npm start, npm test, npm run NAME). Always set a time limit (60 to 300 seconds).
   - Programs with a window (e.g. npm start for Electron) and servers (npm run dev) never end. Do not start them in the foreground and wait for them. Either a short time limit, only to see start errors (they appear in the first seconds), or ask the user to start the app themselves and tell you the error message.
   - Building the Windows package (electron-builder, npm run dist) takes minutes. Results are in dist/ and do not belong in Git.

5. Check without starting: node --check file.js (syntax), npx tsc --noEmit (TypeScript), npm run lint (if available), npm test. Fix the first error message first, then run again. New functions get a test for the normal case and an edge case.

6. Error patterns
   - "Cannot find module": npm ci/install missing, wrong folder (check cwd) or typo in require/import.
   - "ERESOLVE unable to resolve dependency tree": version conflict. Read the cause first. npm install --legacy-peer-deps only as a deliberately named stopgap.
   - "EBUSY", "EPERM", "EACCES": file locked by a running program (is the app still running?) or antivirus. Do not force it as administrator, no sudo.
   - "node-gyp" or build tools error: a native package wants to compile. First try another version or another Node LTS. Large installations (Visual Studio Build Tools) only after asking.
   - Electron "failed to install correctly": repeat npm ci. Usually a blocked download (network, proxy).
   - "engines" warning: Node version does not fit the project. Check the version (node --version).

7. Security. npm runs scripts of the packages on installation. Do not install unknown packages from foreign instructions. npm audit only reads: no blind "npm audit fix --force" (it breaks versions). No keys in package.json or scripts (skill secrets-security).

8. Node in WSL: the Windows node must not be used there. which node must point to /usr or ~/.local, not to /mnt/c. Install the LTS archive from nodejs.org (version from the download page, do not guess) into ~/.local and set the PATH in ~/.profile. No "curl ... | bash". Projects with many files live in the Linux home (skill wsl-basics).

9. New project: npm init -y, entry file, "scripts" with start and test, .gitignore with node_modules/ and dist/, short README with "Setup" and "Start".

Wrap-up: Give Node and npm version, the scripts run and the result (passed, errors with file:line).
