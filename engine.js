'use strict';
/* ══════════════════════════════════════════════════════════════════════════
   engine.js  –  Eingebaute Engine (V92)

   Die LLM Box bringt die Engine mit, auf der auch Ollama, LM Studio und viele andere lokale Server aufbauen:
   llama.cpp (ggml). Gestartet wird dessen `llama-server`, der eine OpenAI-kompatible Schnittstelle (/v1) anbietet.
   Die LLM Box spricht ihn wie jeden anderen Server an (Verbindung „Eingebaute Engine“).

   Aufgaben dieses Moduls (Hauptprozess, ohne Oberfläche):
     1. Engine bereitstellen: mitgelieferte Engine (Ordner `engine/` neben der App, siehe tools/fetch-engine.js)
        oder offizielle Builds von github.com/ggml-org/llama.cpp passend zu System und Grafikkarte laden
        (CPU, Vulkan, CUDA, ROCm, Metal).
     2. Modelle von Hugging Face suchen und laden (GGUF), mit Fortschritt, Fortsetzen nach Abbruch,
        SHA-256-Prüfung, geteilten Dateien (-00001-of-0000N) und Bild-Projektor (mmproj).
     3. Lokale Modelle auflisten: eigener Modellordner, dazu (nur lesend) Modelle aus Ollama und LM Studio.
     4. llama-server starten, überwachen (Protokoll, /health) und beenden.

   Sicherheit: Downloads nur über HTTPS; ein Hugging-Face-Token geht nur an huggingface.co (bei Weiterleitung auf
   andere Hosts wird er entfernt); Pfade aus Repos werden auf „..“ geprüft; gelöscht wird nur im eigenen Modellordner.
   Der Server lauscht standardmäßig nur auf 127.0.0.1.
   ══════════════════════════════════════════════════════════════════════════ */

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const https = require('https');
const http = require('http');
const net = require('net');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { pipeline, Transform } = require('stream');

const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const EXE = IS_WIN ? 'llama-server.exe' : 'llama-server';
const UA = 'LLM-Box (+https://github.com/ReuschlerIT/llm-box)';
const HF = 'https://huggingface.co';
const GH_RELEASES = 'https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=25';
const LOG_CAP = 200000;
const SPLIT_RE = /^(.*)-(\d{5})-of-(\d{5})\.gguf$/i;
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,95}\/[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/;

/* ───────────────────────── Dateiarten in Modell-Repositories ─────────────────────────
   Nicht jede .gguf-Datei ist ein eigenständiges Modell. Ausgeblendet werden:
   - Zusatzmodule für spekulatives Dekodieren (dspark, dflash, draft, mtp, eagle): laufen nur zusammen mit dem Hauptmodell
   - veraltete Fassungen (Ordner „Old_Support“, Dateien „…_Old.gguf“) und die imatrix-Datei
   Bild-Projektoren (mmproj) werden getrennt angeboten. */
const GG_RE = /\.gguf(?:_file)?$/i;
const MAINLINE_DIR_RE = /(^|\/)mainline[^/]*\//i;
const AUX_DIR_RE = /(^|\/)(old[^/]*|legacy|mtp|draft[^/]*|dspark|dflash|eagle\d*|imatrix)\//i;
const AUX_FILE_RE = /^(mtp|draft|dspark|dflash|eagle\d*|imatrix|medusa)[-_.]|[-_](old)\.gguf(_file)?$/i;
const isAuxPath = (p) => AUX_DIR_RE.test(p) || AUX_FILE_RE.test(path.posix.basename(p));
const DRAFT_ARCH_RE = /^(dflash|dspark|eagle\d*|mtp|medusa|draft.*)$/i;

/* Kopf einer GGUF-Datei lesen (nur die ersten MB): Architektur, Name, Typ. Reicht, um Zusatzdateien zu erkennen. */
function ggufInfo(file) {
  const out = { ok: false };
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(4 * 1048576);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    if (n < 24 || buf.toString('latin1', 0, 4) !== 'GGUF') { out.error = 'keine GGUF-Datei'; return out; }
    out.ok = true;
    out.version = buf.readUInt32LE(4);
    let o = 8;
    out.tensors = Number(buf.readBigUInt64LE(o)); o += 8;
    const kvs = Number(buf.readBigUInt64LE(o)); o += 8;
    const SZ = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 };
    const want = { 'general.architecture': 'arch', 'general.name': 'name', 'general.type': 'type', 'general.size_label': 'sizeLabel' };
    const str = () => { const l = Number(buf.readBigUInt64LE(o)); o += 8; const s = buf.toString('utf8', o, o + l); o += l; return s; };
    for (let i = 0; i < kvs && o < n - 12; i++) {
      const key = str();
      const t = buf.readUInt32LE(o); o += 4;
      if (t === 8) { const v = str(); if (want[key]) out[want[key]] = v; }
      else if (t === 9) {
        const at = buf.readUInt32LE(o); o += 4;
        const cnt = Number(buf.readBigUInt64LE(o)); o += 8;
        if (at === 8) for (let k = 0; k < cnt && o < n; k++) { const l = Number(buf.readBigUInt64LE(o)); o += 8 + l; }
        else if (SZ[at]) o += SZ[at] * cnt;
        else break;
      } else if (SZ[t]) {
        if (t === 4 && /\.context_length$/.test(key)) out.ctx = buf.readUInt32LE(o);
        o += SZ[t];
      } else break;
    }
  } catch (e) { if (!out.ok) out.error = e.message; }
  finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  return out;
}

/* Warum diese Datei kein eigenständiges Chat-Modell ist (oder '' wenn sie eins ist) */
function auxReason(info, file) {
  const b = path.basename(String(file || ''));
  if (info && info.ok) {
    if (DRAFT_ARCH_RE.test(info.arch || '')) return 'draft';
    if (/^(adapter|lora)$/i.test(info.type || '')) return 'adapter';
    if (/^mmproj$/i.test(info.type || '') || /^clip$/i.test(info.arch || '')) return 'mmproj';
  }
  if (/^(mtp|draft|dspark|dflash|eagle\d*|medusa)[-_.]/i.test(b)) return 'draft';
  return '';
}

/* ───────────────────────── kleine Helfer ───────────────────────── */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };

function quantOf(name) {
  const m = /(?:^|[-_.])((?:UD-)?(?:IQ\d_[A-Z0-9]+(?:_[A-Z0-9]+)?|Q\d_K(?:_[SMLX]+)?|Q\d_\d(?:_\d_\d)?|TQ\d_\d|F16|BF16|F32|MXFP4(?:_MOE)?|Q\d))(?=[-_.]|$)/i.exec(String(name));
  return m ? m[1].toUpperCase() : '';
}

function freeBytes(dir) {
  try {
    let d = dir;
    while (!exists(d) && path.dirname(d) !== d) d = path.dirname(d);
    const s = fs.statfsSync(d);
    return Number(s.bavail) * Number(s.bsize);
  } catch { return -1; }
}

function run(file, args, { timeout = 20000, cwd, env } = {}) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, cwd, env, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? err.code : 0, out: String(stdout || ''), err: String(stderr || (err && err.message) || '') });
    });
  });
}

/* ───────────────────────── Eigene Engines ─────────────────────────
   Neben dem offiziellen llama.cpp lassen sich eigene Engines eintragen:
   - „llama“: ein anderes llama-server (selbst gebaut, Fork wie ik_llama.cpp). Start wie gewohnt.
   - „cmd“: ein beliebiges Programm mit Startbefehl-Vorlage (z. B. Strata). Platzhalter:
     {model} {mmproj} {port} {host} {access} {ctx} {ngl} {parallel} {alias} {apikey}
     Ist ein Platzhalter leer, entfällt er samt der Option davor (z. B. „--api-key {apikey}“ ohne Schlüssel).
     Beendet sich das Programm mit Code 0 und der Server läuft weiter (z. B. „strata launch --no-tui“),
     gilt er als im Hintergrund laufend; beendet wird dann mit den Stopp-Argumenten. */
const CMD_RE = /\.(cmd|bat)$/i;
const STRATA_PRESET = {
  kind: 'cmd', name: 'Strata',
  args: 'launch --model-path {model} --port {port} --context {ctx} --access {access} --api-key {apikey} --yes --no-tui --restart',
  stopArgs: 'launch --stop', health: '/v1/models',
};
function spawnAny(bin, args, opts) {
  if (IS_WIN && CMD_RE.test(bin)) {   // .cmd/.bat nur über cmd.exe (Node verlangt das seit 2024)
    const q = (a) => (a === '' || /[\s"&|<>^()%!,;=]/.test(a) ? '"' + String(a).replace(/"/g, '""') + '"' : a);
    const line = [bin, ...args].map(q).join(' ');
    return spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"' + line + '"'], { ...opts, windowsVerbatimArguments: true });
  }
  return spawn(bin, args, opts);
}
function killTree(pid, sync = false) {
  if (!pid) return;
  try {
    if (IS_WIN) {
      if (sync) require('child_process').execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore', timeout: 8000 });
      else execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => {});
    } else process.kill(-pid, 'SIGTERM');
  } catch {}
}
function runAny(bin, args, { timeout = 30000, cwd, env } = {}) {
  return new Promise((resolve) => {
    let out = '', err = '', fin = false, c;
    const end = (r) => { if (!fin) { fin = true; clearTimeout(t); resolve(r); } };
    try { c = spawnAny(bin, args, { cwd, env, windowsHide: true, detached: !IS_WIN, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return resolve({ ok: false, code: -1, out: '', err: e.message }); }
    const t = setTimeout(() => { killTree(c.pid); end({ ok: false, code: -1, out, err: err + '\n(Zeitüberschreitung)' }); }, timeout);
    c.stdout.on('data', (d) => { if (out.length < 1e6) out += d; });
    c.stderr.on('data', (d) => { if (err.length < 1e6) err += d; });
    c.on('error', (e) => end({ ok: false, code: -1, out, err: err + e.message }));
    c.on('close', (code) => end({ ok: code === 0, code, out, err }));
  });
}
function expandArgs(tpl, vars) {
  const out = [];
  for (const t of splitArgs(tpl)) {
    const has = /\{\w+\}/.test(t);
    const v = t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined || vars[k] === null ? '' : String(vars[k])));
    if (has && v === '') { if (out.length && /^-/.test(out[out.length - 1])) out.pop(); continue; }
    out.push(v);
  }
  return out;
}
const firstLines = (s, n = 3) => String(s || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, n).join(' · ').slice(0, 300);

/* Argumentzeile „--a 1 --b "x y"“ in eine Liste zerlegen (ohne Shell) */
function splitArgs(s) {
  const out = [];
  const re = /"((?:\\.|[^"\\])*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(String(s || '')))) out.push(m[1] !== undefined ? m[1].replace(/\\(.)/g, '$1') : m[2] !== undefined ? m[2] : m[3]);
  return out;
}

/* HTTPS-Anfrage mit Weiterleitungen. Authorization wird nur an denselben Host weitergegeben. */
function request(url, { headers = {}, timeout = 60000 } = {}, hops = 0) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch { return reject(new Error('Ungültige Adresse: ' + url)); }
    if (u.protocol !== 'https:') return reject(new Error('Nur HTTPS ist erlaubt (' + u.host + ').'));
    const req = https.get(u, { headers: { 'User-Agent': UA, ...headers }, timeout }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        if (hops >= 10) return reject(new Error('Zu viele Weiterleitungen.'));
        const next = new URL(res.headers.location, u);
        const h = { ...headers };
        if (next.host !== u.host) delete h.Authorization;
        return resolve(request(next.href, { headers: h, timeout }, hops + 1));
      }
      resolve(res);
    });
    req.on('timeout', () => req.destroy(new Error('Zeitüberschreitung bei ' + u.host)));
    req.on('error', (e) => reject(new Error(netError(e, u.host))));
  });
}
function netError(e, host) {
  const c = e && e.code;
  if (c === 'ENOTFOUND' || c === 'EAI_AGAIN') return `${host} ist nicht erreichbar (keine Internetverbindung oder DNS-Problem).`;
  if (c === 'ECONNREFUSED' || c === 'ECONNRESET') return `Verbindung zu ${host} abgebrochen (${c}).`;
  if (/certificate|CERT/i.test(String(c) + e.message)) return `Zertifikatsfehler bei ${host}: Ein Proxy oder Virenscanner greift in die Verbindung ein.`;
  return (e && e.message) || String(e);
}

async function getJson(url, headers = {}) {
  const res = await request(url, { headers: { Accept: 'application/json', ...headers }, timeout: 30000 });
  const chunks = [];
  let len = 0;
  for await (const c of res) { len += c.length; if (len > 30 * 1024 * 1024) { res.destroy(); throw new Error('Antwort zu groß.'); } chunks.push(c); }
  const text = Buffer.concat(chunks).toString('utf8');
  if (res.statusCode !== 200) {
    const e = new Error(`HTTP ${res.statusCode}: ${text.slice(0, 200)}`);
    e.status = res.statusCode;
    throw e;
  }
  try { return JSON.parse(text); } catch { throw new Error('Antwort ist kein JSON: ' + text.slice(0, 120)); }
}

/* Datei laden mit Fortsetzen (.part), optional SHA-256 und erwarteter Größe */
async function downloadFile(url, dest, { headers = {}, size = 0, sha256 = '', signal, onProgress } = {}) {
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  const part = dest + '.part';
  let have = 0;
  try { have = (await fsp.stat(part)).size; } catch {}
  if (size && have > size) { await fsp.rm(part, { force: true }); have = 0; }
  const hash = sha256 ? crypto.createHash('sha256') : null;
  if (hash && have > 0) {   // bereits geladenen Teil in die Prüfsumme einrechnen
    await new Promise((resolve, reject) => {
      const rs = fs.createReadStream(part);
      rs.on('data', (d) => hash.update(d));
      rs.on('end', resolve);
      rs.on('error', reject);
    });
  }
  if (signal && signal.aborted) throw new Error('Abgebrochen');
  const h = { ...headers };
  if (have > 0) h.Range = `bytes=${have}-`;
  const res = await request(url, { headers: h, timeout: 90000 });
  if (res.statusCode === 416 && size && have === size) {   // .part ist schon vollständig
    res.resume();
    if (hash && hash.digest('hex').toLowerCase() !== sha256.toLowerCase()) {
      await fsp.rm(part, { force: true });
      throw new Error('Prüfsumme stimmt nicht (Datei beschädigt). Bitte erneut laden.');
    }
  } else {
    if (res.statusCode === 401 || res.statusCode === 403) {
      res.resume();
      const e = new Error(`Zugriff verweigert (HTTP ${res.statusCode}). Das Modell ist zugangsbeschränkt: Auf huggingface.co die Bedingungen des Modells akzeptieren und unter „Einstellungen“ ein Hugging-Face-Token eintragen.`);
      e.status = res.statusCode;
      throw e;
    }
    if (res.statusCode !== 200 && res.statusCode !== 206) { res.resume(); throw new Error(`Download fehlgeschlagen: HTTP ${res.statusCode}`); }
    const append = res.statusCode === 206 && have > 0;
    if (!append) have = 0;   // Server kann nicht fortsetzen (oder neuer Download): von vorn, neue Prüfsumme
    const hsh = append ? hash : (sha256 ? crypto.createHash('sha256') : null);
    const total = size || (have + (+res.headers['content-length'] || 0));
    let done = have;
    const tr = new Transform({
      transform(chunk, _enc, cb) {
        done += chunk.length;
        if (hsh) hsh.update(chunk);
        if (onProgress) onProgress(done, total);
        cb(null, chunk);
      },
    });
    const ws = fs.createWriteStream(part, { flags: append ? 'a' : 'w' });
    const onAbort = () => res.destroy(new Error('Abgebrochen'));
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    try {
      await new Promise((resolve, reject) => pipeline(res, tr, ws, (err) => (err ? reject(err) : resolve())));
    } finally {
      if (signal) signal.removeEventListener('abort', onAbort);
    }
    if (hsh) {
      const got = hsh.digest('hex');
      if (got.toLowerCase() !== sha256.toLowerCase()) {
        await fsp.rm(part, { force: true });
        throw new Error('Prüfsumme stimmt nicht (Datei beschädigt). Bitte erneut laden.');
      }
    }
  }
  const st = await fsp.stat(part);
  if (size && st.size !== size) throw new Error(`Datei unvollständig (${st.size} von ${size} Bytes). Erneut laden setzt fort.`);
  await fsp.rm(dest, { force: true });
  await fsp.rename(part, dest);
  return dest;
}

/* Archiv entpacken: tar kann unter Windows 10/11 (bsdtar) auch ZIP. Rückfall: PowerShell Expand-Archive. */
async function extract(archive, dir) {
  await fsp.mkdir(dir, { recursive: true });
  if (IS_WIN) {
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
    if (exists(tar)) {
      const r = await run(tar, ['-xf', archive, '-C', dir], { timeout: 15 * 60 * 1000 });
      if (r.ok) return;
    }
    if (/\.zip$/i.test(archive)) {
      const ps = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Expand-Archive -LiteralPath $env:LB_A -DestinationPath $env:LB_D -Force'],
        { timeout: 15 * 60 * 1000, env: { ...process.env, LB_A: archive, LB_D: dir } });
      if (ps.ok) return;
      throw new Error('Entpacken fehlgeschlagen: ' + ps.err.slice(0, 300));
    }
    throw new Error('Entpacken fehlgeschlagen (tar.exe fehlt).');
  }
  const r = /\.zip$/i.test(archive) ? await run('unzip', ['-o', '-q', archive, '-d', dir], { timeout: 15 * 60 * 1000 })
    : await run('tar', ['-xzf', archive, '-C', dir], { timeout: 15 * 60 * 1000 });
  if (!r.ok) throw new Error('Entpacken fehlgeschlagen: ' + r.err.slice(0, 300));
}

function findFile(dir, name, depth = 4) {
  let list;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return ''; }
  for (const d of list) if (d.isFile() && d.name.toLowerCase() === name.toLowerCase()) return path.join(dir, d.name);
  if (depth <= 0) return '';
  for (const d of list) if (d.isDirectory()) { const f = findFile(path.join(dir, d.name), name, depth - 1); if (f) return f; }
  return '';
}

function portFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port, host);
  });
}

function httpGetLocal(port, p, timeout = 3000, key = '') {
  return new Promise((resolve) => {
    const headers = { Accept: 'application/json' };
    if (key) headers.Authorization = 'Bearer ' + key;
    const req = http.get({ host: '127.0.0.1', port, path: p, timeout, headers }, (res) => {
      let t = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { if (t.length < 200000) t += d; });
      res.on('end', () => { let json = null; try { json = JSON.parse(t); } catch {} resolve({ status: res.statusCode, json, text: t }); });
    });
    req.on('timeout', () => { req.destroy(); resolve({ status: 0 }); });
    req.on('error', () => resolve({ status: 0 }));
  });
}

/* ───────────────────────── Grafikkarte erkennen ───────────────────────── */

async function detectGpus() {
  const gpus = [];
  const smi = await run('nvidia-smi', ['--query-gpu=name,driver_version,memory.total', '--format=csv,noheader,nounits'], { timeout: 8000 });
  if (smi.ok) {
    for (const line of smi.out.split(/\r?\n/)) {
      const [name, driver, mem] = line.split(',').map((x) => x && x.trim());
      if (name) gpus.push({ vendor: 'nvidia', name, driver: driver || '', vramMB: +mem || 0 });
    }
  }
  if (!gpus.length && IS_WIN) {
    const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name + "|" + $_.AdapterRAM }'], { timeout: 15000 });
    if (r.ok) for (const line of r.out.split(/\r?\n/)) {
      const [name, ram] = line.split('|');
      if (!name || !name.trim() || /basic display|remote|virtual|parsec|citrix/i.test(name)) continue;
      const vendor = /nvidia/i.test(name) ? 'nvidia' : /amd|radeon/i.test(name) ? 'amd' : /intel/i.test(name) ? 'intel' : 'other';
      gpus.push({ vendor, name: name.trim(), driver: '', vramMB: Math.round((+ram || 0) / 1048576) });
    }
  }
  if (!gpus.length && process.platform === 'linux') {
    const r = await run('sh', ['-c', 'lspci 2>/dev/null | grep -Ei "vga|3d|display"'], { timeout: 8000 });
    if (r.ok) for (const line of r.out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const vendor = /nvidia/i.test(line) ? 'nvidia' : /amd|ati|radeon/i.test(line) ? 'amd' : /intel/i.test(line) ? 'intel' : 'other';
      gpus.push({ vendor, name: line.replace(/^.*?:\s*/, '').trim(), driver: '', vramMB: 0 });
    }
  }
  if (IS_MAC) gpus.push({ vendor: 'apple', name: process.arch === 'arm64' ? 'Apple Silicon (Metal)' : 'Mac (Metal)', driver: '', vramMB: 0 });
  return gpus;
}

function autoBackend(gpus) {
  if (IS_MAC) return 'metal';
  if (gpus.some((g) => g.vendor === 'nvidia')) return 'cuda';
  if (gpus.some((g) => g.vendor === 'amd' || g.vendor === 'intel')) return 'vulkan';
  return 'cpu';
}

/* ───────────────────────── Release-Dateien auswählen ───────────────────────── */

const BACKENDS = {
  win32: ['cpu', 'vulkan', 'cuda', 'rocm', 'sycl'],
  linux: ['cpu', 'vulkan', 'cuda', 'rocm'],
  darwin: ['metal'],
};

function assetRules(backend) {
  const a = process.arch === 'arm64' ? 'arm64' : 'x64';
  const ext = '\\.(?:zip|tar\\.gz)$';
  const V = '([\\d.]+)';
  if (IS_MAC) return { main: new RegExp(`^llama-b\\d+-bin-macos-${a}${ext}`) };
  if (IS_WIN) {
    if (backend === 'cuda') return { main: new RegExp(`^llama-b\\d+-bin-win-cuda-${V}-${a}${ext}`), rt: new RegExp(`^cudart-llama-(?:b\\d+-)?bin-win-cuda-${V}-${a}${ext}`) };
    if (backend === 'vulkan') return { main: new RegExp(`^llama-b\\d+-bin-win-vulkan-${a}${ext}`) };
    if (backend === 'rocm') return { main: new RegExp(`^llama-b\\d+-bin-win-(?:rocm|hip)-${V}-${a}${ext}`) };
    if (backend === 'sycl') return { main: new RegExp(`^llama-b\\d+-bin-win-sycl-${a}${ext}`) };
    return { main: new RegExp(`^llama-b\\d+-bin-win-cpu-${a}${ext}`) };
  }
  if (backend === 'cuda') return { main: new RegExp(`^llama-b\\d+-bin-ubuntu-cuda-${V}-${a}${ext}`), rt: new RegExp(`^cudart-llama-(?:b\\d+-)?bin-ubuntu-cuda-${V}-${a}${ext}`) };
  if (backend === 'vulkan') return { main: new RegExp(`^llama-b\\d+-bin-ubuntu-vulkan-${a}${ext}`) };
  if (backend === 'rocm') return { main: new RegExp(`^llama-b\\d+-bin-ubuntu-rocm-${V}-${a}${ext}`) };
  return { main: new RegExp(`^llama-b\\d+-bin-ubuntu-${a}${ext}`) };
}

const verNum = (v) => String(v || '0').split('.').map((x) => +x || 0).reduce((s, x, i) => s + x / Math.pow(1000, i), 0);

/* Liefert { main, rt? } oder null. CUDA: Treiber ab 580 -> neueste CUDA-Version, sonst die neueste unter 13. */
function pickAssets(rel, backend, driverMajor) {
  const rules = assetRules(backend);
  const assets = (rel.assets || []).map((x) => ({ name: x.name, url: x.browser_download_url, size: x.size, digest: x.digest || '' }));
  const mains = assets.map((x) => ({ x, m: rules.main.exec(x.name) })).filter((o) => o.m);
  if (!mains.length) return null;
  if (!rules.rt) return { main: mains[0].x };
  const withVer = mains.map((o) => ({ x: o.x, v: o.m[1] })).sort((p, q) => verNum(q.v) - verNum(p.v));
  const ok = withVer.filter((o) => driverMajor >= 580 || verNum(o.v) < 13);
  const chosen = (ok.length ? ok : withVer)[0];
  const rt = assets.find((x) => { const m = rules.rt.exec(x.name); return m && m[1] === chosen.v; });
  return { main: chosen.x, rt: rt || null, cuda: chosen.v };
}

/* ───────────────────────── Der Manager ───────────────────────── */

class Engine {
  /**
   * @param {object} o
   * @param {string} o.dataDir   Datenordner der App
   * @param {string[]} o.bundledDirs  mögliche Orte einer mitgelieferten Engine
   * @param {(m:object)=>void} o.emit  Ereignisse an die Oberfläche
   * @param {{enc:(s:string)=>string, dec:(s:string)=>string}} [o.secret]  Verschlüsselung für das HF-Token
   */
  constructor({ dataDir, bundledDirs = [], emit = () => {}, secret }) {
    this.dataDir = dataDir;
    this.root = path.join(dataDir, 'engine');
    this.bundledDirs = bundledDirs;
    this.emit = emit;
    this.secret = secret || { enc: (s) => s, dec: (s) => s };
    this.jobs = new Map();
    this.srv = { child: null, state: 'stopped', port: 0, host: '127.0.0.1', model: '', alias: '', log: '', error: '', startedAt: 0, apiKey: '' };
    this.gpus = null;
    this.cfg = this.loadCfg();
    this._logTimer = null;
  }

  /* ── Einstellungen ── */
  cfgFile() { return path.join(this.root, 'config.json'); }
  loadCfg() {
    let c = {};
    try { c = JSON.parse(fs.readFileSync(this.cfgFile(), 'utf8')) || {}; } catch {}
    return {
      modelsDir: c.modelsDir || '',
      backend: c.backend || 'auto',
      hfToken: c.hfToken || '',
      scanOllama: c.scanOllama !== false,
      scanLmStudio: c.scanLmStudio !== false,
      extraFiles: Array.isArray(c.extraFiles) ? c.extraFiles.filter((x) => typeof x === 'string') : [],
      autoStart: !!c.autoStart,
      run: { ctx: 8192, ngl: -1, parallel: 1, port: 8090, lan: false, apiKey: '', extra: '', flashAttn: 'auto', ...(c.run || {}) },
      last: c.last || null,
      engines: (Array.isArray(c.engines) ? c.engines : []).filter((e) => e && typeof e.id === 'string' && typeof e.bin === 'string' && (e.kind === 'llama' || e.kind === 'cmd')),
      engineSel: typeof c.engineSel === 'string' ? c.engineSel : '',
    };
  }
  saveCfg() {
    try { fs.mkdirSync(this.root, { recursive: true }); fs.writeFileSync(this.cfgFile(), JSON.stringify(this.cfg, null, 1)); } catch {}
  }
  modelsDir() { return this.cfg.modelsDir || path.join(this.dataDir, 'models'); }
  token() { try { return this.cfg.hfToken ? this.secret.dec(this.cfg.hfToken) : ''; } catch { return ''; } }
  publicCfg() {
    const { hfToken, ...rest } = this.cfg;
    return { ...rest, hasToken: !!hfToken, modelsDirEffective: this.modelsDir(), defaultModelsDir: path.join(this.dataDir, 'models') };
  }
  setCfg(o = {}) {
    const c = this.cfg;
    if (typeof o.modelsDir === 'string') c.modelsDir = o.modelsDir.trim();
    if (typeof o.backend === 'string' && (o.backend === 'auto' || (BACKENDS[process.platform] || []).includes(o.backend))) c.backend = o.backend;
    if (typeof o.hfToken === 'string') c.hfToken = o.hfToken.trim() ? this.secret.enc(o.hfToken.trim()) : '';
    for (const k of ['scanOllama', 'scanLmStudio', 'autoStart']) if (typeof o[k] === 'boolean') c[k] = o[k];
    if (o.run && typeof o.run === 'object') {
      const r = c.run, n = o.run;
      if (n.ctx !== undefined) r.ctx = Math.max(0, Math.min(1048576, Math.floor(+n.ctx) || 0));
      if (n.ngl !== undefined) r.ngl = Math.max(-1, Math.min(999, Math.floor(+n.ngl)));
      if (n.parallel !== undefined) r.parallel = Math.max(1, Math.min(64, Math.floor(+n.parallel) || 1));
      if (n.port !== undefined) { const p = Math.floor(+n.port); if (p >= 1024 && p <= 65535) r.port = p; }
      if (n.lan !== undefined) r.lan = !!n.lan;
      if (typeof n.apiKey === 'string') r.apiKey = n.apiKey.trim();
      if (typeof n.extra === 'string') r.extra = n.extra.slice(0, 2000);
      if (['auto', 'on', 'off'].includes(n.flashAttn)) r.flashAttn = n.flashAttn;
    }
    this.saveCfg();
    return this.publicCfg();
  }

  /* ── Engine finden ── */
  installFile() { return path.join(this.root, 'engine.json'); }
  installed() {
    const out = [];
    const read = (f, bundled) => {
      try {
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        if ((j.platform && j.platform !== process.platform) || (j.arch && j.arch !== process.arch)) return;   // Build für ein anderes System
        const dir = path.dirname(f);
        const bin = j.binRel ? path.join(dir, j.binRel) : findFile(dir, EXE);
        if (bin && exists(bin)) out.push({ tag: j.tag || '?', backend: j.backend || '?', cuda: j.cuda || '', bin, binDir: path.dirname(bin), bundled, installedAt: j.installedAt || '' });
      } catch {}
    };
    // selbst geladen: engine/<tag>-<backend>/engine.json, der aktive steht in engine/engine.json
    try {
      const act = JSON.parse(fs.readFileSync(this.installFile(), 'utf8'));
      if (act && act.dir) read(path.join(this.root, act.dir, 'engine.json'), false);
    } catch {}
    for (const d of this.bundledDirs) read(path.join(d, 'engine.json'), true);
    // Notfall: llama-server liegt ohne engine.json in einem mitgelieferten Ordner
    if (!out.length) for (const d of this.bundledDirs) { const b = findFile(d, EXE, 3); if (b) out.push({ tag: '?', backend: '?', bin: b, binDir: path.dirname(b), bundled: true }); }
    return out;
  }
  current() { return this.installed()[0] || null; }

  /* ── Eigene Engines ── */
  pubEngine(e) { return { id: e.id, kind: e.kind, name: e.name, bin: e.bin, args: e.args || '', stopArgs: e.stopArgs || '', health: e.health || '', cwd: e.cwd || '', version: e.version || '', warning: e.warning || '', addedAt: e.addedAt || '' }; }
  /** gewählte Engine: eigene (falls gewählt und vorhanden) oder das offizielle llama.cpp */
  active() {
    const e = this.cfg.engines.find((x) => x.id === this.cfg.engineSel);
    if (e) return e;
    const inst = this.current();
    return inst ? { id: '', kind: 'llama', name: 'llama.cpp', bin: inst.bin, builtin: true, inst } : null;
  }
  /** Ordner oder Datei untersuchen und als Engine eintragen */
  async addEngine(p) {
    p = path.resolve(String(p || ''));
    let st;
    try { st = fs.statSync(p); } catch { return { ok: false, error: 'Pfad nicht gefunden.' }; }
    let E = null;
    const strataBin = (root) => {
      const names = IS_WIN ? ['strata.cmd', 'strata.exe', 'strata.bat'] : ['strata'];
      for (const n of names) for (const d of [path.join(root, 'bin'), root, path.join(root, 'terminal', 'bin'), path.join(root, 'terminal')]) if (exists(path.join(d, n))) return path.join(d, n);
      return '';
    };
    if (st.isDirectory()) {
      const bin = findFile(p, EXE, 6);
      if (bin) E = { kind: 'llama', name: path.basename(p) + ' (llama-server)', bin };
      else {
        const sb = strataBin(p);
        if (sb || exists(path.join(p, 'terminal', 'strata.py')) || exists(path.join(p, 'strata.py'))) {
          if (!sb) return { ok: false, error: 'Strata erkannt, aber das Startprogramm (strata.cmd bzw. strata) fehlt in diesem Ordner.' };
          E = { ...STRATA_PRESET, bin: sb, name: 'Strata (' + path.basename(p) + ')' };
        }
      }
      if (!E) return { ok: false, error: 'In diesem Ordner wurde keine startfähige Engine gefunden (weder llama-server noch Strata). Quellcode muss erst gebaut werden.' };
    } else {
      const b = path.basename(p).toLowerCase();
      if (/^llama-server(\.exe)?$/.test(b)) E = { kind: 'llama', name: path.basename(path.dirname(p)) + ' (llama-server)', bin: p };
      else if (/^strata(\.cmd|\.exe|\.bat)?$/.test(b)) E = { ...STRATA_PRESET, bin: p, name: 'Strata' };
      else E = { kind: 'cmd', name: path.basename(p).replace(/\.(exe|cmd|bat)$/i, ''), bin: p, args: '', stopArgs: '', health: '/v1/models', warning: 'Bitte unter „Bearbeiten“ die Startargumente eintragen.' };
    }
    E.id = 'e' + crypto.randomBytes(4).toString('hex');
    E.addedAt = new Date().toISOString();
    if (this.cfg.engines.some((x) => path.resolve(x.bin) === path.resolve(E.bin) && x.kind === E.kind)) return { ok: false, error: 'Diese Engine ist schon eingetragen.' };
    const t = await this.testEngine(E);
    if (E.kind === 'llama' && !t.ok) return { ok: false, error: 'Die Engine startet nicht: ' + t.text };
    this.cfg.engines.push(E);
    if (t.ok) this.cfg.engineSel = E.id;   // funktioniert → gleich verwenden
    this.saveCfg();
    this.emit({ type: 'status' });
    return { ok: true, engine: this.pubEngine(E), selected: this.cfg.engineSel === E.id, warning: E.warning || '' };
  }
  /** Probelauf („--version“), Ergebnis steht in e.version bzw. e.warning */
  async testEngine(e) {
    if (typeof e === 'string') e = this.cfg.engines.find((x) => x.id === e);
    if (!e) return { ok: false, text: 'Engine nicht gefunden.' };
    if (!exists(e.bin)) { e.warning = 'Programm nicht gefunden: ' + e.bin; return { ok: false, text: e.warning }; }
    if (e.kind === 'cmd' && !e.args) return { ok: false, text: e.warning || '' };
    const r = await runAny(e.bin, ['--version'], { timeout: e.kind === 'cmd' ? 90000 : 30000, cwd: e.cwd || path.dirname(e.bin), env: this.childEnv({ binDir: path.dirname(e.bin) }) });
    const txt = firstLines(r.out + '\n' + r.err);
    const ok = r.ok || (e.kind === 'llama' && /version/i.test(txt));
    if (ok) { e.version = txt; e.warning = ''; }
    else {
      e.warning = (e.name.startsWith('Strata') ? 'Strata antwortet noch nicht' : 'Die Engine antwortet nicht') + (txt ? ': ' + txt : '.') +
        (e.name.startsWith('Strata') ? ' Bei einem Quellcode-Ordner zuerst „START-HERE.bat“ (bzw. setup.sh) ausführen: Das richtet Python und die Engine ein. Oder Strata mit dem Installer bzw. „install.ps1“ installieren und dann die installierte „strata“-Datei wählen.' : '');
    }
    this.saveCfg();
    return { ok, text: ok ? txt : e.warning };
  }
  saveEngine(o = {}) {
    const e = this.cfg.engines.find((x) => x.id === o.id);
    if (!e) return { ok: false, error: 'Engine nicht gefunden.' };
    if (typeof o.name === 'string' && o.name.trim()) e.name = o.name.trim().slice(0, 80);
    if (typeof o.bin === 'string' && o.bin.trim()) e.bin = o.bin.trim();
    if (e.kind === 'cmd') {
      if (typeof o.args === 'string') e.args = o.args.slice(0, 2000);
      if (typeof o.stopArgs === 'string') e.stopArgs = o.stopArgs.slice(0, 1000);
      if (typeof o.health === 'string') e.health = /^\/[\w\-./?=&]*$/.test(o.health.trim()) ? o.health.trim() : '/v1/models';
      if (typeof o.cwd === 'string') e.cwd = o.cwd.trim();
      if (e.args && /^Bitte unter/.test(e.warning || '')) e.warning = '';
    }
    this.saveCfg();
    this.emit({ type: 'status' });
    return { ok: true, engine: this.pubEngine(e) };
  }
  selectEngine(id) {
    if (id && !this.cfg.engines.some((x) => x.id === id)) return { ok: false, error: 'Engine nicht gefunden.' };
    this.cfg.engineSel = id || '';
    this.saveCfg();
    this.emit({ type: 'status' });
    return { ok: true };
  }
  delEngine(id) {
    if (this.srv.engineId === id && (this.srv.child || this.srv.detached)) return { ok: false, error: 'Diese Engine läuft gerade. Erst beenden.' };
    this.cfg.engines = this.cfg.engines.filter((x) => x.id !== id);   // nur der Eintrag, keine Dateien
    if (this.cfg.engineSel === id) this.cfg.engineSel = '';
    this.saveCfg();
    this.emit({ type: 'status' });
    return { ok: true };
  }

  async version(inst) {
    if (!inst) return '';
    const r = await run(inst.bin, ['--version'], { timeout: 15000, cwd: inst.binDir, env: this.childEnv(inst) });
    const t = (r.out + '\n' + r.err).split(/\r?\n/).filter((l) => /version|built with/i.test(l)).join(' · ');
    return t.slice(0, 200);
  }
  childEnv(inst) {
    const env = { ...process.env };
    if (!IS_WIN && inst) env.LD_LIBRARY_PATH = inst.binDir + (env.LD_LIBRARY_PATH ? ':' + env.LD_LIBRARY_PATH : '');
    if (IS_MAC && inst) env.DYLD_LIBRARY_PATH = inst.binDir + (env.DYLD_LIBRARY_PATH ? ':' + env.DYLD_LIBRARY_PATH : '');
    return env;
  }

  async status({ withVersion = false, withGpus = false } = {}) {
    if (withGpus || !this.gpus) { try { this.gpus = await detectGpus(); } catch { this.gpus = []; } }
    const inst = this.current();
    const s = this.srv;
    const act = this.active();
    return {
      engines: this.cfg.engines.map((e) => this.pubEngine(e)),
      engineSel: act && !act.builtin ? act.id : '',
      activeName: act ? (act.builtin ? 'llama.cpp' : act.name) : '',
      runnable: !!act && (act.kind === 'llama' || !!act.args),
      platform: process.platform, arch: process.arch,
      backends: BACKENDS[process.platform] || ['cpu'],
      recommended: autoBackend(this.gpus || []),
      gpus: this.gpus || [],
      ramBytes: os.totalmem(),
      engine: inst ? { ...inst, version: withVersion ? await this.version(inst) : undefined } : null,
      server: { state: s.state, port: s.port, host: s.host, model: s.model, alias: s.alias, error: s.error, startedAt: s.startedAt, pid: s.child ? s.child.pid : 0, engineName: s.engineName || '', modelFile: s.modelFile || '', running: !!(s.child || s.detached), baseUrl: s.port ? `http://127.0.0.1:${s.port}/v1` : '', apiKey: s.apiKey ? true : false },
      jobs: [...this.jobs.values()].map((j) => this.pubJob(j)),
      cfg: this.publicCfg(),
      modelsDir: this.modelsDir(),
      free: freeBytes(this.modelsDir()),
    };
  }

  /* ── Aufträge (Downloads) ── */
  pubJob(j) { const { ac, ...p } = j; return p; }
  newJob(kind, label, extra = {}) {
    const j = { id: crypto.randomBytes(5).toString('hex'), kind, label, state: 'running', done: 0, total: 0, speed: 0, file: '', step: '', error: '', startedAt: Date.now(), ac: new AbortController(), ...extra };
    this.jobs.set(j.id, j);
    this.emit({ type: 'job', job: this.pubJob(j) });
    return j;
  }
  jobProgress(j) {
    let last = 0, lastBytes = 0, lastT = Date.now();
    return (done, total) => {
      j.done = j.base + done; j.total = Math.max(j.total, j.base + total);
      const now = Date.now();
      if (now - last < 400) return;
      const dt = (now - lastT) / 1000;
      if (dt >= 1) { j.speed = Math.max(0, (j.done - lastBytes) / dt); lastBytes = j.done; lastT = now; }
      last = now;
      this.emit({ type: 'job', job: this.pubJob(j) });
    };
  }
  endJob(j, state, error = '') {
    j.state = state; j.error = error; j.speed = 0; j.endedAt = Date.now();
    this.emit({ type: 'job', job: this.pubJob(j) });
    const t = setTimeout(() => { if (this.jobs.get(j.id) === j && j.state !== 'running') this.jobs.delete(j.id); }, 10 * 60 * 1000);
    if (t.unref) t.unref();
  }
  cancel(id) {
    const j = this.jobs.get(id);
    if (!j || j.state !== 'running') return { ok: false };
    j.ac.abort();
    return { ok: true };
  }
  clearJobs() { for (const [id, j] of this.jobs) if (j.state !== 'running') this.jobs.delete(id); return { ok: true }; }
  /** abgeschlossenen Auftrag aus der Liste nehmen (sonst kommt er mit dem nächsten Status zurück) */
  dismissJob(id) { const j = this.jobs.get(id); if (j && j.state !== 'running') this.jobs.delete(id); return { ok: true }; }

  /* ── Engine laden ── */
  async releases() {
    const list = await getJson(GH_RELEASES, { Accept: 'application/vnd.github+json' });
    return (Array.isArray(list) ? list : []).filter((r) => r && !r.draft && Array.isArray(r.assets) && r.assets.length > 3);
  }

  async checkUpdate() {
    const gpus = this.gpus || (this.gpus = await detectGpus());
    const backend = this.cfg.backend === 'auto' ? autoBackend(gpus) : this.cfg.backend;
    const rels = await this.releases();
    const drv = Math.floor(+((gpus.find((g) => g.vendor === 'nvidia') || {}).driver || '0').split('.')[0]) || 0;
    const rel = rels.find((r) => pickAssets(r, backend, drv));
    const inst = this.current();
    if (!rel) return { ok: false, error: `Für ${process.platform}/${process.arch} mit „${backend}“ gibt es in den letzten Releases keinen passenden Build.` };
    const a = pickAssets(rel, backend, drv);
    return { ok: true, backend, latest: rel.tag_name, published: rel.published_at, installed: inst ? inst.tag : '', installedBackend: inst ? inst.backend : '', update: !inst || inst.tag !== rel.tag_name || inst.backend !== backend,
      size: a.main.size + (a.rt ? a.rt.size : 0), files: [a.main.name, a.rt && a.rt.name].filter(Boolean) };
  }

  installEngine({ backend: want, tag } = {}) {
    if ([...this.jobs.values()].some((j) => j.kind === 'engine' && j.state === 'running')) return { ok: false, error: 'Die Engine wird bereits geladen.' };
    const j = this.newJob('engine', 'Engine (llama.cpp)', { base: 0 });
    (async () => {
      try {
        j.step = 'Suche passenden Build …'; this.emit({ type: 'job', job: this.pubJob(j) });
        const gpus = this.gpus || (this.gpus = await detectGpus());
        const backend = want && want !== 'auto' ? want : (this.cfg.backend === 'auto' ? autoBackend(gpus) : this.cfg.backend);
        const drv = Math.floor(+((gpus.find((g) => g.vendor === 'nvidia') || {}).driver || '0').split('.')[0]) || 0;
        const rels = await this.releases();
        const rel = tag ? rels.find((r) => r.tag_name === tag) : rels.find((r) => pickAssets(r, backend, drv));
        if (!rel) throw new Error(tag ? `Release ${tag} nicht gefunden.` : `Kein passender Build für ${process.platform}/${process.arch} (${backend}).`);
        const a = pickAssets(rel, backend, drv);
        if (!a) throw new Error(`Release ${rel.tag_name} enthält keinen Build für ${backend}.`);
        if (backend === 'cuda' && !a.rt) throw new Error('Zum CUDA-Build fehlt die passende CUDA-Laufzeit (cudart) im Release.');
        const need = (a.main.size + (a.rt ? a.rt.size : 0)) * 3;
        const free = freeBytes(this.root);
        if (free >= 0 && free < need) throw new Error(`Zu wenig Speicherplatz: etwa ${(need / 1e9).toFixed(1)} GB nötig, frei ${(free / 1e9).toFixed(1)} GB.`);
        const dirName = `${rel.tag_name}-${backend}`.replace(/[^\w.-]/g, '_');
        const target = path.join(this.root, dirName);
        const tmp = target + '.tmp';
        const dl = path.join(this.root, 'downloads');
        await fsp.rm(tmp, { recursive: true, force: true });
        j.total = a.main.size + (a.rt ? a.rt.size : 0);
        const files = [a.main, a.rt].filter(Boolean);
        for (const f of files) {
          j.file = f.name; j.step = 'Lade ' + f.name;
          const dest = path.join(dl, f.name);
          const sha = /^sha256:/i.test(f.digest) ? f.digest.slice(7) : '';
          await downloadFile(f.url, dest, { size: f.size, sha256: sha, signal: j.ac.signal, onProgress: this.jobProgress(j) });
          j.base += f.size;
        }
        j.step = 'Entpacke …'; this.emit({ type: 'job', job: this.pubJob(j) });
        await extract(path.join(dl, a.main.name), tmp);
        const bin = findFile(tmp, EXE, 5);
        if (!bin) throw new Error(`${EXE} wurde im Archiv nicht gefunden.`);
        if (a.rt) await extract(path.join(dl, a.rt.name), path.dirname(bin));   // CUDA-DLLs neben llama-server
        if (!IS_WIN) { try { for (const f of fs.readdirSync(path.dirname(bin))) if (/^llama-|\.so|\.dylib/.test(f)) fs.chmodSync(path.join(path.dirname(bin), f), 0o755); } catch {} }
        const info = { tag: rel.tag_name, backend, platform: process.platform, arch: process.arch, cuda: a.cuda || '', binRel: path.relative(target, bin.replace(tmp, target)), installedAt: new Date().toISOString(), files: files.map((f) => f.name) };
        fs.writeFileSync(path.join(tmp, 'engine.json'), JSON.stringify(info, null, 1));
        // Probelauf
        j.step = 'Prüfe Engine …'; this.emit({ type: 'job', job: this.pubJob(j) });
        const test = await run(bin, ['--version'], { timeout: 30000, cwd: path.dirname(bin), env: this.childEnv({ binDir: path.dirname(bin) }) });
        if (!test.ok && !/version/i.test(test.out + test.err)) throw new Error('Die Engine startet nicht: ' + (test.err || test.out).slice(0, 400));
        const running = this.srv.child && this.srv.state !== 'stopped';
        const old = this.current();
        await fsp.rm(target, { recursive: true, force: true }).catch(() => {});
        await fsp.rename(tmp, target);
        fs.writeFileSync(this.installFile(), JSON.stringify({ dir: dirName }));
        for (const f of files) await fsp.rm(path.join(dl, f.name), { force: true }).catch(() => {});
        // alte, selbst geladene Engines aufräumen (die laufende bleibt bis zum nächsten Start liegen)
        for (const d of fs.readdirSync(this.root, { withFileTypes: true })) {
          if (!d.isDirectory() || d.name === dirName || d.name === 'downloads') continue;
          if (running && old && !old.bundled && old.binDir.startsWith(path.join(this.root, d.name))) continue;
          if (fs.existsSync(path.join(this.root, d.name, 'engine.json')) || d.name.endsWith('.tmp')) await fsp.rm(path.join(this.root, d.name), { recursive: true, force: true }).catch(() => {});
        }
        j.step = `Engine ${rel.tag_name} (${backend}) bereit`;
        this.endJob(j, 'done');
        this.emit({ type: 'status' });
      } catch (e) {
        this.endJob(j, j.ac.signal.aborted ? 'canceled' : 'error', j.ac.signal.aborted ? '' : e.message);
      }
    })();
    return { ok: true, job: this.pubJob(j) };
  }

  removeEngine() {
    if (this.srv.child) return { ok: false, error: 'Erst den Server beenden.' };
    try {
      const act = JSON.parse(fs.readFileSync(this.installFile(), 'utf8'));
      if (act && act.dir) fs.rmSync(path.join(this.root, act.dir), { recursive: true, force: true });
      fs.rmSync(this.installFile(), { force: true });
    } catch {}
    return { ok: true };
  }

  /* ── Hugging Face ── */
  hfHeaders() { const t = this.token(); return t ? { Authorization: 'Bearer ' + t } : {}; }

  async hfSearch({ q = '', sort = 'downloads', limit = 40 } = {}) {
    const s = String(q).trim().slice(0, 120);
    const sortKey = ['downloads', 'likes', 'lastModified', 'trendingScore'].includes(sort) ? sort : 'downloads';
    const url = `${HF}/api/models?filter=gguf&sort=${sortKey}&direction=-1&limit=${Math.min(100, Math.max(5, +limit || 40))}` + (s ? `&search=${encodeURIComponent(s)}` : '');
    const list = await getJson(url, this.hfHeaders());
    const items = (Array.isArray(list) ? list : []).map((m) => ({
      id: m.id || m.modelId, downloads: m.downloads || 0, likes: m.likes || 0, updated: m.lastModified || m.createdAt || '',
      gated: !!m.gated, pipeline: m.pipeline_tag || '', tags: (m.tags || []).filter((t) => !/^(gguf|region:|license:|endpoints|autotrain|text-generation-inference|arxiv:|base_model:|dataset:)/.test(t)).slice(0, 6),
    })).filter((m) => m.id);
    // Sucht jemand ein „normales“ Modell (z. B. „Qwen/Qwen3-8B“), gibt es meist keine GGUF-Dateien im Original.
    // Dann zusätzlich nach dem Modellnamen suchen, damit die GGUF-Fassungen anderer Anbieter erscheinen.
    if (!items.length && s.includes('/')) return this.hfSearch({ q: s.split('/').pop(), sort, limit });
    return { ok: true, items };
  }

  async hfFiles(repo) {
    repo = String(repo || '').trim().replace(/^https?:\/\/huggingface\.co\//i, '').replace(/\/(tree|blob|resolve)\/.*$/, '').replace(/\/$/, '');
    if (!REPO_RE.test(repo)) return { ok: false, error: 'Ungültiger Name. Erwartet „Anbieter/Modell“, z. B. „unsloth/Qwen3-8B-GGUF“.' };
    let info = null;
    try { info = await getJson(`${HF}/api/models/${repo}`, this.hfHeaders()); } catch (e) {
      if (e.status === 404) return { ok: false, error: `„${repo}“ gibt es auf Hugging Face nicht (oder es ist privat).` };
      if (e.status === 401 || e.status === 403) return { ok: false, gated: true, error: 'Zugriff verweigert: Das Modell ist privat oder zugangsbeschränkt. Token unter „Einstellungen“ eintragen.' };
      throw e;
    }
    let tree;
    try { tree = await getJson(`${HF}/api/models/${repo}/tree/main?recursive=true`, this.hfHeaders()); } catch (e) {
      if (e.status === 401 || e.status === 403) return { ok: false, gated: true, error: 'Zugriff verweigert: Auf huggingface.co die Bedingungen des Modells akzeptieren und unter „Einstellungen“ ein Token eintragen.' };
      throw e;
    }
    const files = (Array.isArray(tree) ? tree : []).filter((f) => f && f.type === 'file');
    // Auch „.gguf_file“: So legt z. B. Unsloth Fassungen für das offizielle llama.cpp ab („Mainline_Support/“), damit Werkzeuge sie nicht mit den Hauptdateien verwechseln.
    const gg = files.filter((f) => GG_RE.test(f.path)).map((f) => ({ path: f.path, size: (f.lfs && f.lfs.size) || f.size || 0, sha256: (f.lfs && f.lfs.oid) || '' }));
    const isMainline = (p) => MAINLINE_DIR_RE.test(p);
    const usable = gg.filter((f) => !isAuxPath(f.path));
    const hidden = gg.length - usable.length;
    // Gibt es eigene Dateien für das offizielle llama.cpp, nur diese als Modell anbieten (die anderen brauchen eine Sonderversion)
    const mainline = usable.some((f) => isMainline(f.path) && !/mmproj/i.test(f.path));
    const groups = new Map();
    const mmproj = [];
    for (const f of usable) {
      const base = path.posix.basename(f.path);
      if (/mmproj/i.test(base)) { if (/\.gguf$/i.test(f.path) || isMainline(f.path)) mmproj.push({ ...f, quant: quantOf(base) }); continue; }
      if (mainline ? !isMainline(f.path) : !/\.gguf$/i.test(f.path)) continue;
      const fp = f.path.replace(/_file$/i, '');
      const m = SPLIT_RE.exec(fp);
      const key = m ? m[1] : fp;
      if (!groups.has(key)) groups.set(key, { key, name: path.posix.basename(m ? m[1] : fp.replace(/\.gguf$/i, '')), quant: quantOf(base) || quantOf(f.path), parts: [], size: 0, mainline: isMainline(f.path) });
      const g = groups.get(key);
      g.parts.push(f); g.size += f.size;
    }
    const variants = [...groups.values()].map((g) => { g.parts.sort((a, b) => a.path.localeCompare(b.path)); g.split = g.parts.length > 1; return g; })
      .sort((a, b) => a.size - b.size);
    const local = this.localIndex();
    for (const v of variants) v.local = v.parts.every((p) => local.has(this.localPath(repo, p.path)));
    const card = info.cardData || {};
    const safetensors = files.some((f) => /\.safetensors$/i.test(f.path));
    const res = {
      ok: true, repo, gated: !!info.gated, license: card.license || '', baseModel: [].concat(card.base_model || []).slice(0, 3),
      pipeline: info.pipeline_tag || '', downloads: info.downloads || 0, likes: info.likes || 0, updated: info.lastModified || '',
      ctx: (info.gguf && info.gguf.context_length) || 0, arch: (info.gguf && info.gguf.architecture) || '', params: (info.gguf && info.gguf.total) || 0,
      variants, mmproj, safetensors, hidden, mainline,
    };
    if (!variants.length) {
      // Kein GGUF im Repo: GGUF-Fassungen desselben Modells suchen
      const name = repo.split('/')[1];
      try { const s = await this.hfSearch({ q: name, limit: 12 }); res.alternatives = s.items.filter((x) => x.id !== repo).slice(0, 10); } catch { res.alternatives = []; }
    }
    return res;
  }

  localPath(repo, rel) {
    const parts = String(rel).replace(/\.gguf_file$/i, '.gguf').split('/');   // „.gguf_file“ wird lokal als „.gguf“ gespeichert
    if (parts.some((p) => !p || p === '..' || p === '.' || /[\\:*?"<>|]/.test(p))) throw new Error('Ungültiger Dateipfad im Repository: ' + rel);
    const [owner, name] = repo.split('/');
    return path.join(this.modelsDir(), owner, name, ...parts);
  }
  localIndex() {
    const set = new Set();
    const walk = (d, depth) => {
      let list; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        const p = path.join(d, e.name);
        if (e.isDirectory() && depth < 6) walk(p, depth + 1);
        else if (e.isFile() && /\.gguf$/i.test(e.name)) set.add(p);
      }
    };
    walk(this.modelsDir(), 0);
    return set;
  }

  hfDownload({ repo, files = [], label = '' } = {}) {
    if (!REPO_RE.test(String(repo || ''))) return { ok: false, error: 'Ungültiges Repository.' };
    const list = (Array.isArray(files) ? files : []).filter((f) => f && typeof f.path === 'string' && GG_RE.test(f.path));
    if (!list.length) return { ok: false, error: 'Keine Datei gewählt.' };
    let dests;
    try { dests = list.map((f) => this.localPath(repo, f.path)); } catch (e) { return { ok: false, error: e.message }; }
    const dup = [...this.jobs.values()].find((j) => j.kind === 'model' && j.state === 'running' && j.dests && j.dests.some((d) => dests.includes(d)));
    if (dup) return { ok: false, error: 'Diese Datei wird bereits geladen.' };
    const total = list.reduce((s, f) => s + (+f.size || 0), 0);
    const free = freeBytes(this.modelsDir());
    if (free >= 0 && total && free < total + 512 * 1048576) return { ok: false, error: `Zu wenig Speicherplatz: ${(total / 1e9).toFixed(1)} GB nötig, frei ${(free / 1e9).toFixed(1)} GB.` };
    const j = this.newJob('model', label || `${repo} · ${path.posix.basename(list[0].path)}`, { base: 0, repo, dests, main: dests.find((d) => !/mmproj/i.test(path.basename(d))) || dests[0] });
    j.total = total;
    (async () => {
      try {
        for (let i = 0; i < list.length; i++) {
          const f = list[i];
          j.file = path.posix.basename(f.path); j.step = list.length > 1 ? `Datei ${i + 1} von ${list.length}` : '';
          if (exists(dests[i]) && f.size && fs.statSync(dests[i]).size === +f.size) { j.base += +f.size; continue; }
          const url = `${HF}/${repo}/resolve/main/${f.path.split('/').map(encodeURIComponent).join('/')}`;
          await downloadFile(url, dests[i], { headers: this.hfHeaders(), size: +f.size || 0, sha256: /^[0-9a-f]{64}$/i.test(f.sha256 || '') ? f.sha256 : '', signal: j.ac.signal, onProgress: this.jobProgress(j) });
          j.base += +f.size || fs.statSync(dests[i]).size;
        }
        try {
          const metaF = path.join(this.modelsDir(), ...repo.split('/'), '.llmbox.json');
          let meta = {}; try { meta = JSON.parse(fs.readFileSync(metaF, 'utf8')); } catch {}
          meta.repo = repo; meta.source = `${HF}/${repo}`; meta.files = [...new Set([...(meta.files || []), ...list.map((f) => f.path)])]; meta.updated = new Date().toISOString();
          fs.writeFileSync(metaF, JSON.stringify(meta, null, 1));
        } catch {}
        j.done = j.total; j.step = 'Fertig';
        this.endJob(j, 'done');
        this.emit({ type: 'models' });
      } catch (e) {
        this.endJob(j, j.ac.signal.aborted ? 'canceled' : 'error', j.ac.signal.aborted ? '' : e.message);
      }
    })();
    return { ok: true, job: this.pubJob(j) };
  }

  /* ── Lokale Modelle ── */
  listModels() {
    const out = [];
    const root = this.modelsDir();
    const walk = (d, depth, files) => {
      let list; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        const p = path.join(d, e.name);
        if (e.isDirectory() && depth < 6) walk(p, depth + 1, files);
        else if (e.isFile() && /\.gguf$/i.test(e.name)) files.push(p);
      }
    };
    const fromFiles = (files, source, baseDir) => {
      const byDir = new Map();
      for (const f of files) { const d = path.dirname(f); if (!byDir.has(d)) byDir.set(d, []); byDir.get(d).push(f); }
      for (const [dir, fl] of byDir) {
        const proj = fl.filter((f) => /mmproj/i.test(path.basename(f)));
        const groups = new Map();
        for (const f of fl) {
          if (/mmproj/i.test(path.basename(f))) continue;   // Zusatzmodule (dspark, draft …) bleiben sichtbar, aber gekennzeichnet, damit man sie löschen kann
          const m = SPLIT_RE.exec(path.basename(f));
          const key = m ? path.join(dir, m[1]) : f;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(f);
        }
        for (const [, parts] of groups) {
          parts.sort();
          const m = SPLIT_RE.exec(path.basename(parts[0]));
          const expected = m ? +m[3] : 1;
          let size = 0; for (const p of parts) { try { size += fs.statSync(p).size; } catch {} }
          const rel = baseDir ? path.relative(baseDir, parts[0]).split(path.sep).join('/') : path.basename(parts[0]);
          const info = this.info(parts[0]);
          out.push({
            id: parts[0], file: parts[0], name: rel, source, size, parts: parts.length, complete: parts.length >= expected,
            quant: quantOf(path.basename(parts[0])), mmproj: proj, deletable: source === 'llmbox',
            arch: info.arch || '', aux: auxReason(info, parts[0]), old: /[-_]old\.gguf$/i.test(parts[0]),
          });
        }
      }
    };
    const own = []; walk(root, 0, own); fromFiles(own, 'llmbox', root);
    // zusätzlich gewählte Einzeldateien
    const extra = this.cfg.extraFiles.filter((f) => exists(f) && !own.includes(f));
    fromFiles(extra, 'datei', '');
    if (this.cfg.scanLmStudio) {
      for (const d of [path.join(os.homedir(), '.lmstudio', 'models'), path.join(os.homedir(), '.cache', 'lm-studio', 'models')]) {
        if (!exists(d)) continue;
        const fl = []; walk(d, 0, fl); fromFiles(fl, 'lmstudio', d);
      }
    }
    if (this.cfg.scanOllama) out.push(...this.ollamaModels());
    return { ok: true, items: out, modelsDir: root };
  }

  /* Ollama speichert GGUF-Dateien ohne Endung als „blobs/sha256-…“. Das Manifest nennt die Modell- und Projektor-Schicht. */
  ollamaModels() {
    const base = process.env.OLLAMA_MODELS || path.join(os.homedir(), '.ollama', 'models');
    const man = path.join(base, 'manifests');
    const out = [];
    if (!exists(man)) return out;
    const walk = (d, depth, rel) => {
      let list; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        const p = path.join(d, e.name);
        if (e.isDirectory() && depth < 5) walk(p, depth + 1, [...rel, e.name]);
        else if (e.isFile()) {
          try {
            const j = JSON.parse(fs.readFileSync(p, 'utf8'));
            const layer = (t) => (j.layers || []).find((l) => l.mediaType === t);
            const ml = layer('application/vnd.ollama.image.model');
            if (!ml || !/^sha256:[0-9a-f]{64}$/.test(ml.digest)) continue;
            const blob = path.join(base, 'blobs', ml.digest.replace(':', '-'));
            if (!exists(blob)) continue;
            const pl = layer('application/vnd.ollama.image.projector');
            const projBlob = pl && /^sha256:[0-9a-f]{64}$/.test(pl.digest) ? path.join(base, 'blobs', pl.digest.replace(':', '-')) : '';
            const parts = [...rel, e.name];   // z. B. registry.ollama.ai/library/qwen3/8b
            const ns = parts.length >= 4 && parts[1] !== 'library' ? parts[1] + '/' : '';
            const name = parts.length >= 2 ? `${ns}${parts[parts.length - 2]}:${parts[parts.length - 1]}` : parts.join('/');
            const info = this.info(blob);
            out.push({ id: blob, file: blob, name, source: 'ollama', size: ml.size || 0, parts: 1, complete: true, quant: '', mmproj: projBlob && exists(projBlob) ? [projBlob] : [], deletable: false, arch: info.arch || '', aux: auxReason(info, '') });
          } catch {}
        }
      }
    };
    walk(man, 0, []);
    return out;
  }

  /* GGUF-Kopf mit Zwischenspeicher (Pfad + Größe + Änderungszeit) */
  info(file) {
    let st; try { st = fs.statSync(file); } catch { return { ok: false }; }
    const k = `${file}|${st.size}|${st.mtimeMs}`;
    this._info = this._info || new Map();
    if (!this._info.has(k)) this._info.set(k, ggufInfo(file));
    return this._info.get(k);
  }

  addFile(file) {
    if (!file || !/\.gguf$/i.test(file) || !exists(file)) return { ok: false, error: 'Bitte eine .gguf-Datei wählen.' };
    if (!this.cfg.extraFiles.includes(file)) this.cfg.extraFiles.push(file);
    this.saveCfg();
    return { ok: true };
  }

  async deleteModel(file) {
    const root = path.resolve(this.modelsDir());
    const f = path.resolve(String(file || ''));
    if (this.cfg.extraFiles.includes(file)) {   // fremde Datei: nur aus der Liste nehmen
      this.cfg.extraFiles = this.cfg.extraFiles.filter((x) => x !== file);
      this.saveCfg();
      return { ok: true, removedFromList: true };
    }
    if (!f.startsWith(root + path.sep)) return { ok: false, error: 'Gelöscht werden nur Modelle im eigenen Modellordner.' };
    if ((this.srv.child || this.srv.detached) && this.srv.modelFile && path.resolve(this.srv.modelFile) === f) return { ok: false, error: 'Das Modell läuft gerade. Erst den Server beenden.' };
    const m = SPLIT_RE.exec(path.basename(f));
    const dir = path.dirname(f);
    const victims = m ? fs.readdirSync(dir).filter((n) => { const k = SPLIT_RE.exec(n); return k && k[1] === m[1]; }).map((n) => path.join(dir, n)) : [f];
    for (const v of victims) { await fsp.rm(v, { force: true }); await fsp.rm(v + '.part', { force: true }); }
    // leere Ordner bis zum Modellordner entfernen (Projektor und .llmbox.json bleiben, solange noch ein Modell daneben liegt)
    let d = dir;
    while (d.startsWith(root + path.sep)) {
      let rest; try { rest = fs.readdirSync(d); } catch { break; }
      const models = rest.filter((n) => /\.gguf$/i.test(n) && !/mmproj/i.test(n));
      if (models.length) break;
      if (rest.some((n) => fs.statSync(path.join(d, n)).isDirectory())) break;
      for (const n of rest) await fsp.rm(path.join(d, n), { force: true });
      await fsp.rmdir(d).catch(() => {});
      d = path.dirname(d);
    }
    this.emit({ type: 'models' });
    return { ok: true, files: victims.length };
  }

  /* ── Server ── */
  emitSrv() { this.emit({ type: 'server', server: (({ child, log, stopCmd, ...s }) => ({ ...s, pid: child ? child.pid : 0, apiKey: !!s.apiKey, running: !!(child || s.detached) }))(this.srv) }); }
  addLog(t) {
    const s = this.srv;
    s.log = (s.log + t).slice(-LOG_CAP);
    if (this._logTimer) return;
    this._logTimer = setTimeout(() => { this._logTimer = null; this.emit({ type: 'log', tail: s.log.slice(-6000) }); }, 300);
  }
  log() { return { ok: true, log: this.srv.log }; }

  /** Prüft die Modelldatei vor dem Start. Liefert eine Fehlermeldung oder ''. */
  checkModel(file, needGguf) {
    if (!file || !exists(file)) return 'Modelldatei nicht gefunden.';
    if (fs.statSync(file).isDirectory()) return needGguf ? 'Bitte eine .gguf-Datei wählen.' : '';
    const info = this.info(file);
    if (info.error === 'keine GGUF-Datei') return needGguf ? 'Die Datei ist keine GGUF-Datei und kann nicht gestartet werden.' : '';
    const aux = auxReason(info, file);
    if (aux === 'draft') return `Diese Datei ist kein eigenständiges Modell, sondern ein Zusatzmodul für spekulatives Dekodieren (Architektur „${info.arch || '?'}“, z. B. „dspark“ oder „draft“). Es läuft nur zusammen mit dem Hauptmodell. Bitte im selben Repository die eigentliche Modelldatei laden (z. B. …Q4_K_M.gguf).`;
    if (aux === 'adapter') return 'Diese Datei ist ein LoRA-Adapter, kein eigenständiges Modell. Er braucht das passende Grundmodell.';
    if (aux === 'mmproj') return 'Diese Datei ist ein Bild-Projektor (mmproj), kein eigenständiges Modell. Er wird zusammen mit dem Hauptmodell geladen.';
    return '';
  }

  async start(o = {}) {
    const E = this.active();
    if (!E) return { ok: false, error: 'Die Engine ist noch nicht installiert. Bitte zuerst unter „Engine“ laden.' };
    const file = String(o.model || '');
    const bad = this.checkModel(file, E.kind === 'llama');
    if (bad) return { ok: false, error: bad };
    if (E.kind === 'cmd') return this.startCmd(E, o);
    if (!exists(E.bin)) return { ok: false, error: 'Engine-Programm nicht gefunden: ' + E.bin };
    const inst = E.inst || { bin: E.bin, binDir: path.dirname(E.bin) };
    const r = { ...this.cfg.run, ...(o.run || {}) };
    if (this.srv.child || this.srv.detached) await this.stop();
    const host = r.lan ? '0.0.0.0' : '127.0.0.1';
    let port = Math.floor(+r.port) || 8090;
    for (let i = 0; i < 30 && !(await portFree(port, host)); i++) port++;
    const alias = String(o.alias || path.basename(file).replace(/(-\d{5}-of-\d{5})?\.gguf$/i, '')).slice(0, 120) || 'local';
    const args = ['-m', file, '--host', host, '--port', String(port), '--alias', alias, '--jinja'];
    if (+r.ctx > 0) args.push('-c', String(Math.floor(+r.ctx)));
    const ngl = Math.floor(+r.ngl);
    args.push('-ngl', String(ngl < 0 ? 999 : ngl));
    if (+r.parallel > 1) args.push('-np', String(Math.floor(+r.parallel)));
    if (o.mmproj && exists(o.mmproj)) args.push('--mmproj', o.mmproj);
    if (r.flashAttn && r.flashAttn !== 'auto') args.push('-fa', r.flashAttn);
    if (r.apiKey) args.push('--api-key', r.apiKey);
    args.push(...splitArgs(r.extra));
    const s = this.srv;
    Object.assign(s, { state: 'starting', port, host, model: alias, alias, modelFile: file, mmproj: o.mmproj || '', error: '', startedAt: Date.now(), log: '', apiKey: r.apiKey || '', args, engineId: E.id, engineName: E.builtin ? 'llama.cpp' : E.name, detached: false, stopCmd: null });
    this.addLog(`> ${path.basename(inst.bin)} ${args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ').replace(/(--api-key )\S+/, '$1***')}\n`);
    let child;
    try {
      child = spawn(inst.bin, args, { cwd: inst.binDir, env: this.childEnv(inst), windowsHide: true, detached: !IS_WIN, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      s.state = 'error'; s.error = e.message; this.emitSrv();
      return { ok: false, error: e.message };
    }
    s.child = child;
    child.stdout.on('data', (d) => this.addLog(String(d)));
    child.stderr.on('data', (d) => this.addLog(String(d)));
    child.on('error', (e) => { this.addLog('\n' + e.message + '\n'); });
    child.on('exit', (code, sig) => {
      if (s.child !== child) return;
      s.child = null;
      if (s.state !== 'stopping') { s.state = 'error'; s.error = this.explainExit(code, s.log); }
      else s.state = 'stopped';
      this.addLog(`\n[Engine beendet: ${code !== null ? 'Code ' + code : sig}]\n`);
      this.emitSrv();
    });
    this.cfg.last = { model: file, mmproj: o.mmproj || '', alias };
    this.saveCfg();
    this.emitSrv();
    // Warten, bis /health „ok“ meldet (große Modelle brauchen eine Weile)
    const t0 = Date.now();
    while (Date.now() - t0 < 20 * 60 * 1000) {
      if (s.child !== child) return { ok: false, error: s.error || 'Die Engine wurde beendet.', log: s.log.slice(-3000) };
      const h = await httpGetLocal(port, '/health', 2500, r.apiKey);
      if (h.status === 200) {
        s.state = 'ready'; this.emitSrv();
        return { ok: true, port, baseUrl: `http://127.0.0.1:${port}/v1`, alias, apiKey: r.apiKey || '' };
      }
      await sleep(700);
    }
    s.error = 'Die Engine antwortet nicht (Zeitüberschreitung).';
    await this.stop();
    s.state = 'error'; this.emitSrv();
    return { ok: false, error: s.error };
  }

  /** Eigene Engine mit Startbefehl (z. B. Strata) */
  async startCmd(E, o) {
    if (!exists(E.bin)) return { ok: false, error: 'Programm nicht gefunden: ' + E.bin };
    if (!E.args) return { ok: false, error: 'Für diese Engine ist noch kein Startbefehl eingetragen (Engine → Bearbeiten).' };
    const file = String(o.model || '');
    const r = { ...this.cfg.run, ...(o.run || {}) };
    if (this.srv.child || this.srv.detached) await this.stop();
    const host = r.lan ? '0.0.0.0' : '127.0.0.1';
    let port = Math.floor(+r.port) || 8090;
    for (let i = 0; i < 30 && !(await portFree(port, host)); i++) port++;
    const alias = String(o.alias || path.basename(file).replace(/(-\d{5}-of-\d{5})?\.gguf$/i, '')).slice(0, 120) || 'local';
    const ngl = Math.floor(+r.ngl);
    const vars = { model: file, mmproj: o.mmproj && exists(o.mmproj) ? o.mmproj : '', port, host, access: r.lan ? 'lan' : 'local', ctx: +r.ctx > 0 ? Math.floor(+r.ctx) : '',
      ngl: ngl < 0 ? 999 : ngl, parallel: Math.max(1, Math.floor(+r.parallel) || 1), alias, apikey: r.apiKey || '' };
    const args = expandArgs(E.args, vars);
    const cwd = E.cwd && exists(E.cwd) ? E.cwd : path.dirname(E.bin);
    const env = this.childEnv({ binDir: path.dirname(E.bin) });
    const s = this.srv;
    Object.assign(s, { state: 'starting', port, host, model: alias, alias, modelFile: file, mmproj: vars.mmproj, error: '', startedAt: Date.now(), log: '', apiKey: r.apiKey || '', args,
      engineId: E.id, engineName: E.name, detached: false, stopCmd: E.stopArgs ? { bin: E.bin, args: expandArgs(E.stopArgs, vars), cwd, env } : null });
    this.addLog(`> ${path.basename(E.bin)} ${args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ').replace(/(--api-key )\S+/, '$1***')}\n`);
    let child;
    try { child = spawnAny(E.bin, args, { cwd, env, windowsHide: true, detached: !IS_WIN, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { s.state = 'error'; s.error = e.message; this.emitSrv(); return { ok: false, error: e.message }; }
    s.child = child;
    child.stdout.on('data', (d) => this.addLog(String(d)));
    child.stderr.on('data', (d) => this.addLog(String(d)));
    child.on('error', (e) => { this.addLog('\n' + e.message + '\n'); });
    child.on('exit', (code, sig) => {
      if (s.child !== child) return;
      s.child = null;
      if (s.state === 'stopping') s.state = 'stopped';
      else if (code === 0 && (s.state === 'starting' || s.state === 'ready')) {   // Programm kehrt zurück, Server läuft weiter
        s.detached = true;
        this.addLog('\n[Startprogramm beendet, der Server läuft im Hintergrund weiter]\n');
      } else { s.state = 'error'; s.error = this.explainExit(code, s.log, E); }
      if (!s.detached) this.addLog(`\n[Engine beendet: ${code !== null ? 'Code ' + code : sig}]\n`);
      this.emitSrv();
    });
    this.cfg.last = { model: file, mmproj: o.mmproj || '', alias };
    this.saveCfg();
    this.emitSrv();
    const hp = E.health || '/v1/models';
    const t0 = Date.now();
    while (Date.now() - t0 < 30 * 60 * 1000) {
      if (s.state === 'error' || s.state === 'stopped' || s.state === 'stopping') return { ok: false, error: s.error || 'Die Engine wurde beendet.', log: s.log.slice(-3000) };
      const h = await httpGetLocal(port, hp, 2500, r.apiKey);
      if (h.status === 200) {
        const id = h.json && Array.isArray(h.json.data) && h.json.data[0] && h.json.data[0].id;
        if (id) { s.alias = s.model = String(id); }
        s.state = 'ready'; this.emitSrv();
        return { ok: true, port, baseUrl: `http://127.0.0.1:${port}/v1`, alias: s.alias, apiKey: r.apiKey || '' };
      }
      if (h.status === 401 || h.status === 403) {
        const err = 'Der Server verlangt einen API-Schlüssel. Unter „Einstellungen“ einen Schlüssel eintragen (er wird als {apikey} übergeben).';
        await this.stop(); s.state = 'error'; s.error = err; this.emitSrv();
        return { ok: false, error: err };
      }
      await sleep(1000);
    }
    s.error = 'Die Engine antwortet nicht (Zeitüberschreitung).';
    const err = s.error;
    await this.stop();
    s.state = 'error'; s.error = err; this.emitSrv();
    return { ok: false, error: err };
  }

  explainExit(code, log, E) {
    if (E && E.kind === 'cmd') {
      const l = String(log || '');
      if (/no usable Python|cannot find strata\.py|is not recognized|nicht als interner oder externer Befehl/i.test(l)) return 'Das Programm lässt sich nicht ausführen (z. B. fehlt Python oder die Installation ist unvollständig). Bei Strata aus dem Quellcode zuerst „START-HERE.bat“ ausführen oder Strata installieren.';
      if (/address already in use|port .* (in use|busy|belegt)/i.test(l)) return 'Der Port ist belegt. Anderen Port wählen.';
      if (/model type is not supported by the Strata engine|cannot be used as they are/i.test(l)) return 'Strata unterstützt dieses Modell nicht. Strata läuft nur mit seinen eigenen Modellfamilien (z. B. Qwen3.8-Flash-Next, Qwen3.6-35B-A3B, Inkling 2 Mini, Hy4-Flash). Andere Modelle mit „llama.cpp (offiziell)“ starten.';
      const last = l.split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !/^[>[]/.test(x)).pop();
      return `${E.name} wurde beendet (Code ${code})${last ? ': ' + last.slice(0, 400) : '. Details im Protokoll.'}`;
    }
    const l = String(log || '');
    if (/out of memory|cudaMalloc failed|failed to allocate|ErrorOutOfDeviceMemory|not enough memory/i.test(l)) return 'Zu wenig Grafik- oder Arbeitsspeicher. Kleinere Quantisierung wählen, den Kontext verkleinern oder weniger Schichten auf die GPU legen (GPU-Schichten).';
    const ua = /unknown model architecture: '([^']+)'/i.exec(l);
    if (ua) return `Diese Engine-Version kennt die Modellarchitektur „${ua[1]}“ nicht. Erst unter „Engine“ → „Nach Update suchen“ aktualisieren. Hilft das nicht, braucht das Modell (noch) eine Sonderversion und läuft mit dem offiziellen llama.cpp nicht.`;
    if (/check_tensor_dims|wrong shape|missing tensor|wrong number of tensors|tensor '[^']+' not found/i.test(l)) return 'Die Datei passt nicht zu dem Aufbau, den llama.cpp für dieses Modell erwartet. Meist ist es eine Zusatzdatei (z. B. „dspark“ oder „draft“ für spekulatives Dekodieren), eine veraltete Fassung („Old“) oder eine Sonderfassung für ein anderes Programm. Bitte eine andere Datei aus dem Repository wählen (bei Unsloth oft im Ordner „Mainline_Support“) oder die Engine aktualisieren.';
    if (/unknown model architecture|unsupported model|invalid magic|failed to load model|error loading model/i.test(l)) return 'Das Modell lässt sich nicht laden: Format oder Architektur wird von dieser Engine-Version nicht unterstützt (Engine aktualisieren) oder die Datei ist beschädigt.';
    if (/address already in use|bind.*failed|couldn't bind/i.test(l)) return 'Der Port ist belegt. Anderen Port wählen.';
    if (/error while loading shared libraries|\.dll was not found|cannot open shared object|0xc0000135/i.test(l) || code === 3221225781) return 'Eine Bibliothek fehlt (z. B. CUDA- oder Vulkan-Treiber). Andere Engine-Variante wählen (z. B. Vulkan oder CPU) oder den Grafiktreiber aktualisieren.';
    if (/invalid argument|unknown argument|error: invalid/i.test(l)) return 'Unbekannte Startoption. „Weitere Optionen“ prüfen.';
    return `Die Engine wurde unerwartet beendet (Code ${code}). Details im Protokoll.`;
  }

  async stop() {
    const s = this.srv;
    const sc = s.stopCmd;
    if (sc && (s.child || s.detached)) {   // eigener Stopp-Befehl (z. B. „strata launch --stop“)
      const was = s.state;
      s.state = 'stopping'; this.emitSrv();
      this.addLog(`\n> ${path.basename(sc.bin)} ${sc.args.join(' ')}\n`);
      const r = await runAny(sc.bin, sc.args, { timeout: 120000, cwd: sc.cwd, env: sc.env });
      this.addLog(r.out + r.err);
      if (!r.ok && s.detached && !s.child) { s.state = was === 'stopping' ? 'error' : was; s.error = 'Beenden fehlgeschlagen. Details im Protokoll.'; this.emitSrv(); return { ok: false, error: s.error }; }
      s.detached = false;
    }
    s.detached = false;
    const c = s.child;
    if (!c) { s.state = 'stopped'; this.emitSrv(); return { ok: true }; }
    s.state = 'stopping';
    this.emitSrv();
    return new Promise((resolve) => {
      const done = () => { clearTimeout(t); resolve({ ok: true }); };
      c.once('exit', done);
      try {
        if (IS_WIN) execFile('taskkill', ['/pid', String(c.pid), '/T', '/F'], { windowsHide: true }, () => {});
        else process.kill(-c.pid, 'SIGTERM');
      } catch { try { c.kill(); } catch {} }
      const t = setTimeout(() => { try { if (!IS_WIN) process.kill(-c.pid, 'SIGKILL'); else c.kill(); } catch {} s.child = null; s.state = 'stopped'; this.emitSrv(); resolve({ ok: true }); }, 8000);
    });
  }

  stopSync() {
    const s = this.srv;
    for (const j of this.jobs.values()) if (j.state === 'running') j.ac.abort();
    if (s.stopCmd && (s.child || s.detached)) {
      const sc = s.stopCmd;
      try {
        const cp = require('child_process');
        if (IS_WIN && CMD_RE.test(sc.bin)) {
          const q = (a) => (a === '' || /[\s"&|<>^()%!,;=]/.test(a) ? '"' + String(a).replace(/"/g, '""') + '"' : a);
          cp.execFileSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"' + [sc.bin, ...sc.args].map(q).join(' ') + '"'], { cwd: sc.cwd, env: sc.env, windowsHide: true, stdio: 'ignore', timeout: 60000, windowsVerbatimArguments: true });
        } else cp.execFileSync(sc.bin, sc.args, { cwd: sc.cwd, env: sc.env, windowsHide: true, stdio: 'ignore', timeout: 60000 });
      } catch {}
      s.detached = false;
    }
    const c = s.child;
    if (!c) return;
    s.state = 'stopping';
    killTree(c.pid, true);
  }
}

module.exports = { Engine, ggufInfo, auxReason, isAuxPath, quantOf, splitArgs, expandArgs, spawnAny, runAny, STRATA_PRESET, pickAssets, assetRules, autoBackend, SPLIT_RE, getJson, downloadFile, extract, findFile, run, GH_RELEASES, EXE };
