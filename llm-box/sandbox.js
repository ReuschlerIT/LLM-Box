'use strict';
/* sandbox.js  –  Sandbox für die KI (Version 1.0.91)

   Eine Sandbox ist ein Container (Docker oder Podman), in dem die KI Tests und Installationen ausführt, statt den Rechner des Nutzers zu verändern.
   Die Oberfläche zeigt alles in einer Konsole; der Nutzer kann eingreifen (Stopp, Übernehmen, Behalten, Löschen, eigene Befehle).

   Sicherheit (bewusst eng gehalten):
   - Alle Aufrufe ohne Shell: Argumentlisten für die Docker-CLI, jede Eingabe wird vorher geprüft (Name, Image, Pfade, Ports, Zahlen).
   - Angefasst werden nur Container mit dem Label llmbox.sandbox=1 UND dem Namenspräfix llmbox-sbx-. Fremde Container sind unerreichbar.
   - Keine --privileged, keine Host-Verzeichnisse als Volume, kein Docker-Socket, kein Host-Netzwerk. Veröffentlichte Ports nur an 127.0.0.1.
   - Grenzen: Arbeitsspeicher, CPU, Prozesse (--pids-limit), no-new-privileges. Netzwerk wahlweise aus (none).
   - Dateien gehen nur über docker cp / stdin; die Host-Seite prüft main.js (nur innerhalb des Workspace-Ordners).
   - Unbenutzte Sandboxes werden nach einer einstellbaren Zeit gelöscht, beim Beenden der App auch (außer „behalten“). */
const cp = require('child_process');

const PREFIX = 'llmbox-sbx-';
const LABEL = 'llmbox.sandbox';
const IMG_RE = /^[A-Za-z0-9][A-Za-z0-9._\/:@-]{0,199}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,23}$/;
const PATH_RE = /^\/[^\0\r\n]{0,400}$/;
const LOG_CAP = 200000;
const OUT_CAP = 12000;
const MAX_PUT = 2 * 1024 * 1024;

function trimOut(t, cap = OUT_CAP) {
  t = String(t || '');
  if (t.length <= cap) return t;
  const head = t.slice(0, Math.floor(cap * 0.35));
  const tail = t.slice(t.length - Math.floor(cap * 0.65));
  return `${head}\n\n[… ${t.length - head.length - tail.length} Zeichen ausgelassen. Filtere die Ausgabe (grep, head, tail) oder leite sie in eine Datei in der Sandbox um.]\n\n${tail}`;
}
const clamp = (v, lo, hi, dflt) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt; };
const rid = () => Math.random().toString(36).slice(2, 8);

class Sandboxes {
  constructor(o = {}) {
    this.spawn = o.spawn || cp.spawn;
    this.getEnv = o.getEnv || (async () => process.env);
    this.emit = o.emit || (() => {});
    this.store = o.store || { load: () => ({}), save: () => {} };
    this.registerKill = o.registerKill || (() => {});
    this.unregisterKill = o.unregisterKill || (() => {});
    this.now = o.now || (() => Date.now());
    this.sweepMs = o.sweepMs || 30000;
    this.cfg = { enabled: true, idleDeleteMin: 30, deleteOnQuit: true, maxSandboxes: 3, memoryMb: 2048, cpus: 2 };
    this.bin = null;
    this.det = null;
    this.items = new Map();   // Containername -> Laufzeitdaten
    this.logs = new Map();    // Containername -> Konsolentext
    this.execs = new Map();   // Exec-ID -> { name, kill }
    this.timer = null;
    let st = {}; try { st = this.store.load() || {}; } catch { st = {}; }
    this.pinned = new Set(Array.isArray(st.pinned) ? st.pinned.filter((x) => typeof x === 'string') : []);
  }

  /* ───── Konfiguration, Zustand, Konsole ───── */
  setConfig(c = {}) {
    const k = this.cfg;
    if (typeof c.enabled === 'boolean') k.enabled = c.enabled;
    if (c.idleDeleteMin !== undefined) k.idleDeleteMin = clamp(c.idleDeleteMin, 0, 10080, k.idleDeleteMin);
    if (typeof c.deleteOnQuit === 'boolean') k.deleteOnQuit = c.deleteOnQuit;
    if (c.maxSandboxes !== undefined) k.maxSandboxes = Math.round(clamp(c.maxSandboxes, 1, 10, k.maxSandboxes));
    if (c.memoryMb !== undefined) k.memoryMb = Math.round(clamp(c.memoryMb, 128, 32768, k.memoryMb));
    if (c.cpus !== undefined) k.cpus = clamp(c.cpus, 0.1, 32, k.cpus);
    this._timer();
    return { ...k };
  }
  _timer() {
    if (this.cfg.enabled && this.bin && !this.timer) { this.timer = setInterval(() => this.sweep().catch(() => {}), this.sweepMs); if (this.timer.unref) this.timer.unref(); }
    if ((!this.cfg.enabled || !this.bin) && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  _savePins() { try { this.store.save({ pinned: [...this.pinned] }); } catch { /* Zustand ist nur eine Bequemlichkeit */ } }
  log(name, src, text) {
    if (!text) return;
    let t = (this.logs.get(name) || '') + `\u0001${src}\u0002${text}`;
    if (t.length > LOG_CAP) t = t.slice(t.length - LOG_CAP);
    this.logs.set(name, t);
    this.emit({ type: 'log', name, src, text, ts: this.now() });
  }
  getLog(name) { return this.logs.get(name) || ''; }
  _changed() { this.emit({ type: 'list' }); }
  touch(name) { const it = this.items.get(name); if (it) it.lastUsed = this.now(); }
  snapshot() {
    const now = this.now(), idle = this.cfg.idleDeleteMin;
    return [...this.items.values()].map((it) => {
      const pinned = this.pinned.has(it.name);
      const busy = [...this.execs.values()].filter((e) => e.name === it.name).length;
      const left = pinned || !(idle > 0) || busy ? null : Math.max(0, Math.ceil((it.lastUsed + idle * 60000 - now) / 1000));
      return { name: it.name, short: it.name.slice(PREFIX.length), image: it.image, status: it.status, chat: it.chat || '', created: it.created, pinned, lock: !!it.lock, busy, idleLeft: left, memoryMb: it.memoryMb || null, cpus: it.cpus || null, network: it.network || '', ports: it.ports || [] };
    }).sort((a, b) => a.created - b.created);
  }

  /* ───── Docker-CLI ───── */
  async _env() { try { return await this.getEnv(); } catch { return process.env; } }
  /* Startet ein Programm ohne Shell. Liefert { child, done } – done ergibt { code, out, err, error }. */
  async _proc(bin, args, o = {}) {
    const env = await this._env();
    let child;
    try { child = this.spawn(bin, args, { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) { return { child: null, done: Promise.resolve({ code: null, out: '', err: '', error: e.message }) }; }
    let out = '', err = '', over = false;
    const done = new Promise((resolve) => {
      let finished = false;
      const fin = (r) => { if (finished) return; finished = true; clearTimeout(tm); resolve({ code: r.code, out, err, error: r.error, timedOut: over }); };
      const tm = o.timeoutMs ? setTimeout(() => { over = true; try { child.kill(); } catch {} fin({ code: null, error: 'timeout' }); }, o.timeoutMs) : null;
      child.on('error', (e) => fin({ code: null, error: e.code === 'ENOENT' ? 'ENOENT' : e.message }));
      child.on('close', (code) => fin({ code }));
      if (child.stdout) child.stdout.on('data', (d) => { const s = d.toString('utf8'); out += s; if (out.length > 4000000) out = out.slice(-3000000); if (o.onOut) o.onOut(s); });
      if (child.stderr) child.stderr.on('data', (d) => { const s = d.toString('utf8'); err += s; if (err.length > 4000000) err = err.slice(-3000000); if (o.onErr) o.onErr(s); });
    });
    if (child.stdin) { try { if (o.input !== undefined) child.stdin.write(o.input); child.stdin.end(); } catch {} }
    return { child, done };
  }
  async _run(args, o) { const p = await this._proc(this.bin, args, o); return p.done; }

  /* Gibt es Docker/Podman und läuft der Dienst? */
  async detect(force) {
    if (this.det && !force) return this.det;
    let found = null;
    for (const bin of ['docker', 'podman']) {
      const p = await this._proc(bin, ['--version'], { timeoutMs: 8000 });
      const v = await p.done;
      if (v.code !== 0) continue;
      found = found || bin;
      const q = await this._proc(bin, ['info'], { timeoutMs: 25000 });
      const i = await q.done;
      if (i.code === 0) {
        this.bin = bin;
        this.det = { ok: true, bin, version: (v.out.match(/\d+\.\d+(?:\.\d+)?/) || [''])[0] };
        this._timer();
        return this.det;
      }
    }
    this.bin = null;
    this.det = found ? { ok: false, reason: 'daemon', bin: found } : { ok: false, reason: 'missing' };
    this._timer();
    return this.det;
  }

  /* Bestand abgleichen: nur Container mit unserem Label und Präfix. Fremde und verwaiste (aus früheren Sitzungen) werden übernommen. */
  async list() {
    if (!this.bin) return this.snapshot();
    const r = await this._run(['ps', '-a', '--filter', `label=${LABEL}=1`, '--format', '{{.Names}}|{{.Image}}|{{.State}}|{{.Labels}}'], { timeoutMs: 20000 });
    if (r.code !== 0) return this.snapshot();
    const seen = new Set();
    for (const line of r.out.split('\n')) {
      const p = line.trim().split('|');
      if (p.length < 3 || !p[0].startsWith(PREFIX)) continue;
      const name = p[0], labels = {};
      for (const kv of (p.slice(3).join('|') || '').split(',')) { const i = kv.indexOf('='); if (i > 0) labels[kv.slice(0, i)] = kv.slice(i + 1); }
      seen.add(name);
      const prev = this.items.get(name);
      const status = /^running/i.test(p[2]) ? 'running' : /^(created|paused|restarting)/i.test(p[2]) ? p[2].toLowerCase() : 'stopped';
      if (prev) { prev.status = status; prev.image = p[1]; }
      else this.items.set(name, { name, image: p[1], status, chat: labels['llmbox.chat'] || '', created: Number(labels['llmbox.created']) || this.now(), lastUsed: this.now(), lock: false });
    }
    for (const name of [...this.items.keys()]) if (!seen.has(name)) { this.items.delete(name); this.pinned.delete(name); }
    return this.snapshot();
  }

  _resolve(n) {
    n = String(n || '').trim();
    if (!n) { const all = [...this.items.keys()]; return all.length === 1 ? all[0] : ''; }
    if (this.items.has(n)) return n;
    if (this.items.has(PREFIX + n)) return PREFIX + n;
    return '';
  }
  _need(name) {
    const full = this._resolve(name);
    if (!full) return { err: `Sandbox „${name || ''}“ gibt es nicht.${this.items.size ? ' Vorhanden: ' + [...this.items.keys()].map((x) => x.slice(PREFIX.length)).join(', ') + '.' : ' Es gibt keine Sandbox: erst mit action=create anlegen.'}` };
    return { full, it: this.items.get(full) };
  }
  _guard(it, source) {
    if (source === 'ai' && it.lock) return 'Der Nutzer hat die Sandbox übernommen und arbeitet selbst darin. Warte, frage nach oder lege eine eigene Sandbox an.';
    return '';
  }

  /* ───── Anlegen, Strom, Löschen ───── */
  async create(o = {}) {
    if (!this.bin) return { ok: false, error: 'Docker oder Podman ist nicht verfügbar.' };
    await this.list();
    const image = String(o.image || 'ubuntu:24.04').trim();
    if (!IMG_RE.test(image) || image.includes('..')) return { ok: false, error: 'Ungültiger Image-Name.' };
    let slug = String(o.name || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
    if (slug && !SLUG_RE.test(slug)) slug = '';
    slug = slug || rid();
    const name = PREFIX + slug;
    if (this.items.has(name)) return { ok: false, error: `Eine Sandbox „${slug}“ gibt es schon.` };
    if (this.items.size >= this.cfg.maxSandboxes) return { ok: false, error: `Höchstens ${this.cfg.maxSandboxes} Sandboxes gleichzeitig. Lösche eine nicht mehr benötigte (action=delete).` };
    const memoryMb = Math.round(clamp(o.memoryMb, 128, 32768, this.cfg.memoryMb));
    const cpus = clamp(o.cpus, 0.1, 32, this.cfg.cpus);
    const network = o.network === 'none' ? 'none' : 'default';
    const ports = [];
    for (const p of Array.isArray(o.ports) ? o.ports : []) {
      const m = /^(\d{4,5}):(\d{1,5})$/.exec(String(p).trim());
      if (!m || +m[1] < 1024 || +m[1] > 65535 || +m[2] < 1 || +m[2] > 65535) return { ok: false, error: `Ungültiger Port „${p}“ (Form: Host:Container, Host-Port 1024 bis 65535).` };
      ports.push(`${m[1]}:${m[2]}`);
    }
    this.items.set(name, { name, image, status: 'creating', chat: String(o.chat || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40), created: this.now(), lastUsed: this.now(), lock: false, memoryMb, cpus, network, ports });
    this._changed();
    this.log(name, 'sys', `Sandbox „${slug}“ wird angelegt: ${image}, ${memoryMb} MB, ${cpus} CPU, Netzwerk ${network === 'none' ? 'aus' : 'an'}`);
    if (ports.length) this.log(name, 'sys', `Ports: ${ports.map((p) => '127.0.0.1:' + p).join(' ')}`);
    const fail = (msg) => { this.items.delete(name); this._changed(); this.log(name, 'err', msg); return { ok: false, error: msg }; };
    const have = await this._run(['image', 'inspect', image], { timeoutMs: 30000 });
    if (have.code !== 0) {
      this.log(name, 'sys', `Image „${image}“ wird geladen …`);
      const pull = await this._run(['pull', image], { timeoutMs: 30 * 60000, onOut: (s) => this.log(name, 'out', s), onErr: (s) => this.log(name, 'err', s) });
      if (pull.code !== 0) return fail(`Image „${image}“ konnte nicht geladen werden${pull.timedOut ? ' (Zeitlimit)' : ''}. ${trimOut(pull.err || pull.out, 600)}`);
    }
    const it = this.items.get(name);
    const args = ['run', '-d', '--init', '--name', name, '--label', `${LABEL}=1`, '--label', `llmbox.chat=${it.chat}`, '--label', `llmbox.created=${it.created}`,
      '--memory', `${memoryMb}m`, '--cpus', String(cpus), '--pids-limit', '512', '--security-opt', 'no-new-privileges', '-w', '/work'];
    if (network === 'none') args.push('--network', 'none');
    for (const p of ports) args.push('-p', `127.0.0.1:${p}`);
    args.push('--entrypoint', 'tail', image, '-f', '/dev/null');
    const run = await this._run(args, { timeoutMs: 120000 });
    if (run.code !== 0) return fail(`Container konnte nicht gestartet werden. ${trimOut(run.err || run.out, 600)}`);
    it.status = 'running';
    this.log(name, 'sys', 'Sandbox läuft. Arbeitsordner: /work');
    this._changed();
    return { ok: true, name, short: slug, image, memoryMb, cpus, network, ports };
  }

  async power(name, action) {
    const n = this._need(name); if (n.err) return { ok: false, error: n.err };
    if (!['start', 'stop', 'restart'].includes(action)) return { ok: false, error: 'Unbekannte Aktion.' };
    const args = action === 'start' ? ['start', n.full] : action === 'stop' ? ['stop', '-t', '3', n.full] : ['restart', '-t', '3', n.full];
    if (action !== 'start') this._killAll(n.full);
    this.log(n.full, 'sys', action === 'start' ? 'Sandbox wird hochgefahren …' : action === 'stop' ? 'Sandbox wird heruntergefahren …' : 'Sandbox wird neu gestartet …');
    const r = await this._run(args, { timeoutMs: 60000 });
    if (r.code !== 0) { this.log(n.full, 'err', trimOut(r.err || r.out, 400)); return { ok: false, error: trimOut(r.err || r.out, 400) || 'Fehlgeschlagen.' }; }
    n.it.status = action === 'stop' ? 'stopped' : 'running'; n.it.lastUsed = this.now();
    this.log(n.full, 'sys', n.it.status === 'running' ? 'Sandbox läuft.' : 'Sandbox ist heruntergefahren (Dateien bleiben erhalten).');
    this._changed();
    return { ok: true, status: n.it.status };
  }

  async update(name, o = {}) {
    const n = this._need(name); if (n.err) return { ok: false, error: n.err };
    const memoryMb = Math.round(clamp(o.memoryMb, 128, 32768, 0)), cpus = clamp(o.cpus, 0.1, 32, 0);
    if (!memoryMb && !cpus) return { ok: false, error: 'Nichts zu ändern: memory_mb und/oder cpus angeben.' };
    const args = ['update'];
    if (memoryMb) args.push('--memory', `${memoryMb}m`, '--memory-swap', `${memoryMb}m`);
    if (cpus) args.push('--cpus', String(cpus));
    args.push(n.full);
    const r = await this._run(args, { timeoutMs: 30000 });
    if (r.code !== 0) return { ok: false, error: trimOut(r.err || r.out, 400) || 'Fehlgeschlagen.' };
    if (memoryMb) n.it.memoryMb = memoryMb; if (cpus) n.it.cpus = cpus;
    n.it.lastUsed = this.now();
    this.log(n.full, 'sys', `Grenzen geändert:${memoryMb ? ' ' + memoryMb + ' MB' : ''}${cpus ? ' ' + cpus + ' CPU' : ''}`);
    this._changed();
    return { ok: true, memoryMb: n.it.memoryMb, cpus: n.it.cpus };
  }

  async remove(name, o = {}) {
    const n = this._need(name); if (n.err) return { ok: false, error: n.err };
    if (this.pinned.has(n.full) && o.source === 'ai') return { ok: false, error: 'Der Nutzer hat diese Sandbox auf „behalten“ gestellt. Sie kann nur der Nutzer löschen.' };
    this._killAll(n.full);
    const r = await this._run(['rm', '-f', n.full], { timeoutMs: 60000 });
    if (r.code !== 0 && !/No such container|no container/i.test(r.err)) return { ok: false, error: trimOut(r.err || r.out, 400) || 'Fehlgeschlagen.' };
    this.log(n.full, 'sys', o.reason || 'Sandbox gelöscht.');
    this.items.delete(n.full); if (this.pinned.delete(n.full)) this._savePins();
    this._changed();
    return { ok: true };
  }
  async removeAll(o = {}) {
    await this.list();
    let n = 0;
    for (const name of [...this.items.keys()]) { if ((await this.remove(name, { source: o.source || 'user', reason: o.reason || 'Sandbox gelöscht (alle).' })).ok) n++; }
    return { ok: true, removed: n };
  }

  /* ───── Befehle, Dateien ───── */
  _killAll(name) { for (const [id, e] of [...this.execs]) if (e.name === name) { try { e.kill(); } catch {} this.execs.delete(id); this.unregisterKill(id); } }
  stopRunning(name) { const n = this._need(name); if (n.err) return { ok: false, error: n.err }; let k = 0; for (const e of this.execs.values()) if (e.name === n.full) { try { e.kill(); k++; } catch {} } return { ok: true, stopped: k }; }

  async exec(o = {}) {
    const n = this._need(o.name); if (n.err) return { ok: false, result: n.err };
    const source = o.source === 'user' ? 'user' : 'ai';
    const g = this._guard(n.it, source); if (g) return { ok: false, result: g, locked: true };
    if (n.it.status !== 'running') return { ok: false, result: 'Die Sandbox läuft nicht. Starte sie mit action=start.' };
    const command = String(o.command || '');
    if (!command.trim()) return { ok: false, result: 'command darf nicht leer sein.' };
    if (command.length > 20000) return { ok: false, result: 'command ist zu lang (höchstens 20000 Zeichen). Schreibe lange Skripte mit action=put in eine Datei und führe sie aus.' };
    const workdir = o.workdir ? String(o.workdir) : '/work';
    if (!PATH_RE.test(workdir)) return { ok: false, result: 'Ungültiges workdir (absoluter Pfad in der Sandbox).' };
    const secs = Math.round(clamp(o.timeout, 1, 3600, 120));
    const id = String(o.id || 'x' + rid()), marker = `llmbox-exec-${rid()}${rid()}`;
    const script = 'if command -v timeout >/dev/null 2>&1; then exec timeout -s KILL "$1" sh -c "$2" "$3"; else exec sh -c "$2" "$3"; fi';
    this.touch(n.full);
    this.log(n.full, source, '$ ' + command);
    let buf = '', aborted = false;
    const onText = (s, src) => { buf += s; if (buf.length > 2000000) buf = buf.slice(-1500000); this.log(n.full, src, s); if (o.onData) o.onData(s); };
    const p = await this._proc(this.bin, ['exec', '-w', workdir, n.full, 'sh', '-c', script, 'llmbox-wrap', String(secs), command, marker], { timeoutMs: (secs + 15) * 1000, onOut: (s) => onText(s, 'out'), onErr: (s) => onText(s, 'err') });
    const kill = () => { aborted = true; try { p.child && p.child.kill(); } catch {} this._proc(this.bin, ['exec', n.full, 'sh', '-c', 'pkill -f "$1" 2>/dev/null; true', 'sh', marker], { timeoutMs: 10000 }).catch(() => {}); };
    this.execs.set(id, { name: n.full, kill });
    this.registerKill(id, kill);
    this._changed();
    const r = await p.done;
    this.execs.delete(id); this.unregisterKill(id);
    this.touch(n.full); this._changed();
    const code = r.code;
    const tail = aborted ? '\n[Vom Nutzer abgebrochen]' : r.timedOut || code === 137 ? `\n[Zeitlimit von ${secs} s erreicht oder Befehl abgebrochen]` : r.error && code === null ? `\n[Fehler: ${r.error}]` : '';
    this.log(n.full, 'sys', code === 0 ? 'Exit-Code 0' : `Exit-Code ${code === null ? '?' : code}${tail ? ' (abgebrochen)' : ''}`);
    return { ok: code === 0, code, result: `Exit-Code ${code === null ? '?' : code}\n${trimOut(buf)}${tail}` };
  }

  async put(o = {}) {
    const n = this._need(o.name); if (n.err) return { ok: false, error: n.err };
    const g = this._guard(n.it, o.source === 'user' ? 'user' : 'ai'); if (g) return { ok: false, error: g, locked: true };
    if (n.it.status !== 'running') return { ok: false, error: 'Die Sandbox läuft nicht. Starte sie mit action=start.' };
    const path = String(o.path || ''), content = String(o.content ?? '');
    if (!PATH_RE.test(path) || path.endsWith('/')) return { ok: false, error: 'path muss ein absoluter Dateipfad in der Sandbox sein (z. B. /work/test.py).' };
    if (Buffer.byteLength(content) > MAX_PUT) return { ok: false, error: 'Inhalt ist größer als 2 MB.' };
    const r = await (await this._proc(this.bin, ['exec', '-i', n.full, 'sh', '-c', 'mkdir -p "$(dirname "$1")" && cat > "$1"', 'sh', path], { timeoutMs: 60000, input: content })).done;
    this.touch(n.full);
    if (r.code !== 0) return { ok: false, error: trimOut(r.err || r.out, 400) || 'Schreiben fehlgeschlagen.' };
    this.log(n.full, 'sys', `Datei geschrieben: ${path} (${Buffer.byteLength(content)} Bytes)`);
    return { ok: true, bytes: Buffer.byteLength(content) };
  }
  async get(o = {}) {
    const n = this._need(o.name); if (n.err) return { ok: false, error: n.err };
    if (n.it.status !== 'running') return { ok: false, error: 'Die Sandbox läuft nicht. Starte sie mit action=start.' };
    const path = String(o.path || '');
    if (!PATH_RE.test(path)) return { ok: false, error: 'path muss ein absoluter Dateipfad in der Sandbox sein.' };
    const r = await (await this._proc(this.bin, ['exec', n.full, 'sh', '-c', 'cat -- "$1"', 'sh', path], { timeoutMs: 60000 })).done;
    this.touch(n.full);
    if (r.code !== 0) return { ok: false, error: trimOut(r.err || r.out, 400) || 'Lesen fehlgeschlagen (gibt es die Datei?).' };
    this.log(n.full, 'sys', `Datei gelesen: ${path}`);
    return { ok: true, content: trimOut(r.out, 20000) };
  }
  /* docker cp: die Host-Seite hat main.js bereits auf den Workspace beschränkt. */
  async copy(o = {}) {
    const n = this._need(o.name); if (n.err) return { ok: false, error: n.err };
    const g = this._guard(n.it, o.source === 'user' ? 'user' : 'ai'); if (g) return { ok: false, error: g, locked: true };
    const cpath = String(o.container || '');
    if (!PATH_RE.test(cpath)) return { ok: false, error: 'path muss ein absoluter Pfad in der Sandbox sein.' };
    if (!o.host) return { ok: false, error: 'Kein Pfad im Workspace.' };
    const args = o.dir === 'in' ? ['cp', String(o.host), `${n.full}:${cpath}`] : ['cp', `${n.full}:${cpath}`, String(o.host)];
    const r = await this._run(args, { timeoutMs: 5 * 60000 });
    this.touch(n.full);
    if (r.code !== 0) return { ok: false, error: trimOut(r.err || r.out, 400) || 'Kopieren fehlgeschlagen.' };
    this.log(n.full, 'sys', o.dir === 'in' ? `Aus dem Workspace in die Sandbox kopiert: ${cpath}` : `Aus der Sandbox in den Workspace kopiert: ${cpath}`);
    return { ok: true };
  }

  /* ───── Nutzer greift ein ───── */
  pin(name, on) { const n = this._need(name); if (n.err) return { ok: false, error: n.err }; if (on) this.pinned.add(n.full); else this.pinned.delete(n.full); this._savePins(); this.touch(n.full); this._changed(); return { ok: true, pinned: !!on }; }
  lock(name, on) {
    const n = this._need(name); if (n.err) return { ok: false, error: n.err };
    n.it.lock = !!on; this.touch(n.full);
    this.log(n.full, 'sys', on ? 'Nutzer hat die Sandbox übernommen: Aktionen der KI werden abgewiesen.' : 'Nutzer hat die Sandbox an die KI zurückgegeben.');
    this._changed(); return { ok: true, lock: !!on };
  }

  /* ───── Aufräumen ───── */
  async sweep() {
    const idle = this.cfg.idleDeleteMin; if (!(idle > 0)) return 0;
    let n = 0;
    for (const s of this.snapshot()) {
      if (s.pinned || s.busy || s.status === 'creating') continue;
      const it = this.items.get(s.name);
      if (this.now() - it.lastUsed >= idle * 60000) { if ((await this.remove(s.name, { source: 'user', reason: `Automatisch gelöscht: seit ${idle} Minuten nicht mehr benutzt.` })).ok) n++; }
    }
    return n;
  }
  /* Beim Beenden der App (synchron, best effort): alle nicht behaltenen Sandboxes entfernen. */
  cleanupSync() {
    if (!this.bin || !this.cfg.deleteOnQuit) return 0;
    const names = [...this.items.keys()].filter((x) => !this.pinned.has(x));
    if (!names.length) return 0;
    try { cp.execFileSync(this.bin, ['rm', '-f', ...names], { timeout: 20000, windowsHide: true, stdio: 'ignore' }); } catch { return 0; }
    return names.length;
  }
  dispose() { if (this.timer) { clearInterval(this.timer); this.timer = null; } for (const [id, e] of [...this.execs]) { try { e.kill(); } catch {} this.execs.delete(id); } }
}

module.exports = { Sandboxes, PREFIX, LABEL, trimOut };
