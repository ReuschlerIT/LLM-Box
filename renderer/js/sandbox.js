'use strict';
/* ══════════════════════════════════════════════════════════════════════════
   sandbox.js (Oberfläche)  –  Sandbox für die KI (Version 1.0.91)

   Die KI bekommt EIN Werkzeug „sandbox“ mit einer Aktion (create, list, start, stop, exec, put, get, copy_in, copy_out, update, delete).
   Ein Werkzeug statt elf, damit die Schema-Größe im Prompt klein bleibt (rund 400 Token, und nur, wenn Docker/Podman da ist).
   Der Container selbst läuft im Hauptprozess (sandbox.js im Programmordner). Hier stehen: Werkzeug und Hinweis für die KI, Freigaben,
   die schwebende Konsole (zeigt alles, was in der Sandbox passiert, mit Eingriffsknöpfen) und die Einstellungen.
   ══════════════════════════════════════════════════════════════════════════ */

const SBX = { det: null, list: [], sel: '', logs: new Map(), panel: null, open: false, paint: null, timer: null };
const SBX_ACTS = ['create', 'list', 'start', 'stop', 'exec', 'put', 'get', 'copy_in', 'copy_out', 'update', 'delete'];
const SBX_LOGCAP = 3000;

const sbxCfg = () => {
  const c = S.settings.sandbox || (S.settings.sandbox = {});
  const d = { enabled: true, approval: 'files', idleDeleteMin: 30, deleteOnQuit: true, maxSandboxes: 3, memoryMb: 2048, cpus: 2, autoOpen: true };
  for (const k of Object.keys(d)) if (c[k] === undefined || c[k] === null) c[k] = d[k];
  return c;
};
const sbxApi = () => (typeof api !== 'undefined' && api.sandbox ? api.sandbox : null);
const sbxLang = () => (['de', 'en', 'fr'].includes(S.settings.uiLang) ? S.settings.uiLang : 'de');

/* ───── Texte für die KI (je Sprache) ───── */
const SBX_DESC = {
  de: 'Isolierte Testumgebung (Container) für Tests und Installationen, damit der Rechner des Nutzers unberührt bleibt. action: create (image, z. B. ubuntu:24.04 oder python:3.12-slim), list, start, stop (herunterfahren), exec (command in /work), put/get (Datei IN der Sandbox schreiben/lesen), copy_in/copy_out (Datei zwischen Workspace und Sandbox), update (Grenzen), delete. Der Nutzer sieht alles in einer Konsole und kann eingreifen. Lösche die Sandbox, wenn du fertig bist; unbenutzte werden automatisch gelöscht.',
  en: 'Isolated test environment (container) for tests and installations, so the user’s computer stays untouched. action: create (image, e.g. ubuntu:24.04 or python:3.12-slim), list, start, stop (shut down), exec (command in /work), put/get (write/read a file INSIDE the sandbox), copy_in/copy_out (file between workspace and sandbox), update (limits), delete. The user sees everything in a console and can intervene. Delete the sandbox when you are done; unused ones are deleted automatically.',
  fr: 'Environnement de test isolé (conteneur) pour tests et installations, afin que l’ordinateur de l’utilisateur reste intact. action : create (image, p. ex. ubuntu:24.04 ou python:3.12-slim), list, start, stop (arrêter), exec (command dans /work), put/get (écrire/lire un fichier DANS la sandbox), copy_in/copy_out (fichier entre workspace et sandbox), update (limites), delete. L’utilisateur voit tout dans une console et peut intervenir. Supprimez la sandbox quand vous avez fini ; celles qui ne servent plus sont supprimées automatiquement.',
};
const SBX_PARAM = {
  de: { name: 'Name der Sandbox (bei create optional, sonst zufällig)', image: 'Container-Image (create)', command: 'Shell-Befehl in der Sandbox (exec), nicht interaktiv', timeout: 'Zeitlimit in Sekunden (exec, Standard 120)', workdir: 'Arbeitsordner in der Sandbox (exec, Standard /work)', path: 'Absoluter Pfad IN der Sandbox (put, get, copy_in, copy_out)', content: 'Dateiinhalt (put)', local: 'Pfad im Workspace (copy_in, copy_out)', memory_mb: 'Arbeitsspeicher-Grenze in MB (create, update)', cpus: 'CPU-Grenze (create, update)', network: 'create: default = Internet an, none = aus (für Tests ohne Netz)', ports: 'create: Ports als „Host:Container“, z. B. 8080:80 (nur lokal erreichbar)' },
  en: { name: 'Sandbox name (optional for create, otherwise random)', image: 'Container image (create)', command: 'Shell command in the sandbox (exec), non-interactive', timeout: 'Time limit in seconds (exec, default 120)', workdir: 'Working folder in the sandbox (exec, default /work)', path: 'Absolute path INSIDE the sandbox (put, get, copy_in, copy_out)', content: 'File content (put)', local: 'Path in the workspace (copy_in, copy_out)', memory_mb: 'Memory limit in MB (create, update)', cpus: 'CPU limit (create, update)', network: 'create: default = internet on, none = off (for tests without network)', ports: 'create: ports as “host:container”, e.g. 8080:80 (reachable locally only)' },
  fr: { name: 'Nom de la sandbox (facultatif pour create, sinon aléatoire)', image: 'Image du conteneur (create)', command: 'Commande shell dans la sandbox (exec), non interactive', timeout: 'Limite de temps en secondes (exec, 120 par défaut)', workdir: 'Dossier de travail dans la sandbox (exec, /work par défaut)', path: 'Chemin absolu DANS la sandbox (put, get, copy_in, copy_out)', content: 'Contenu du fichier (put)', local: 'Chemin dans le workspace (copy_in, copy_out)', memory_mb: 'Limite de mémoire en Mo (create, update)', cpus: 'Limite de CPU (create, update)', network: 'create : default = internet actif, none = coupé (tests sans réseau)', ports: 'create : ports « hôte:conteneur », p. ex. 8080:80 (accessibles en local seulement)' },
};
const SBX_HINT = {
  de: 'SANDBOX: Für Tests und Installationen nutze das Werkzeug sandbox (Container) statt den Rechner des Nutzers zu verändern. Der Nutzer sieht die Konsole live. Lösche die Sandbox, wenn du fertig bist.',
  en: 'SANDBOX: For tests and installations use the sandbox tool (container) instead of changing the user’s computer. The user sees the console live. Delete the sandbox when you are done.',
  fr: 'SANDBOX : pour les tests et installations, utilisez l’outil sandbox (conteneur) au lieu de modifier l’ordinateur de l’utilisateur. L’utilisateur voit la console en direct. Supprimez la sandbox quand vous avez fini.',
};

/* Verfügbar: Desktop-Fassung, eingeschaltet, Docker/Podman läuft, Dateizugriff und „Befehle ausführen“ an. */
function sbxOn(chat) {
  return !!(sbxApi() && sbxCfg().enabled && SBX.det && SBX.det.ok && typeof useTools === 'function' && useTools(chat) && (typeof execOn !== 'function' || execOn()));
}
function sandboxTools(base, chat) {
  if (!sbxOn(chat)) return base;
  const l = sbxLang(), P = SBX_PARAM[l];
  const str = (k) => ({ type: 'string', description: P[k] });
  return [...(base || []), { type: 'function', function: { name: 'sandbox', description: SBX_DESC[l], parameters: { type: 'object', properties: {
    action: { type: 'string', enum: SBX_ACTS }, name: str('name'), image: str('image'), command: str('command'), timeout: { type: 'integer', description: P.timeout }, workdir: str('workdir'),
    path: str('path'), content: str('content'), local: str('local'), memory_mb: { type: 'integer', description: P.memory_mb }, cpus: { type: 'number', description: P.cpus },
    network: { type: 'string', enum: ['default', 'none'], description: P.network }, ports: { type: 'array', items: { type: 'string' }, description: P.ports },
  }, required: ['action'] } } }];
}
const sandboxSystem = (chat) => (sbxOn(chat) ? '\n\n' + SBX_HINT[sbxLang()] : '');

/* ───── Zustand, Ereignisse ───── */
let sbxRefreshT = null;
async function sbxRefresh() {
  const a = sbxApi(); if (!a) return;
  try { const l = await a.list(); SBX.list = Array.isArray(l) ? l : []; } catch { /* Dienst nicht erreichbar: Liste bleibt */ }
  let refill = false;
  if (SBX.sel && !SBX.list.some((s) => s.name === SBX.sel) && SBX.list.length) { SBX.sel = SBX.list[SBX.list.length - 1].name; refill = true; }   // sonst bleibt die letzte Ausgabe der gelöschten Sandbox stehen („gelöscht“)
  if (!SBX.sel && SBX.list.length) { SBX.sel = SBX.list[SBX.list.length - 1].name; refill = true; }
  sbxPaint();
  if (refill && SBX.open) { await sbxLoadLog(SBX.sel); sbxOutFill(); }
}
const sbxRefreshSoon = () => { clearTimeout(sbxRefreshT); sbxRefreshT = setTimeout(sbxRefresh, 150); };
function sbxPaint() {
  sbxChip();
  if (SBX.panel && SBX.open) sbxPanelPaint();
  if (SBX.paint) SBX.paint();
}
function sbxPush() {
  const a = sbxApi(); if (!a) return;
  const c = sbxCfg();
  a.config({ enabled: c.enabled, idleDeleteMin: +c.idleDeleteMin, deleteOnQuit: !!c.deleteOnQuit, maxSandboxes: +c.maxSandboxes, memoryMb: +c.memoryMb, cpus: +c.cpus });
}
async function sbxDetect(force) {
  const a = sbxApi(); if (!a) return null;
  try { SBX.det = await a.detect(!!force); } catch (e) { SBX.det = { ok: false, reason: 'error', message: String(e && e.message || e) }; }
  sbxPush();
  if (SBX.det && SBX.det.ok) await sbxRefresh(); else sbxPaint();
  return SBX.det;
}
function sbxLogAdd(name, src, text) {
  let l = SBX.logs.get(name); if (!l) { l = []; SBX.logs.set(name, l); }
  l.push({ src, text });
  if (l.length > SBX_LOGCAP) l.splice(0, l.length - SBX_LOGCAP);
  if (SBX.open && SBX.sel === name) sbxOutAppend({ src, text });
}
async function sbxLoadLog(name) {
  const a = sbxApi(); if (!a || SBX.logs.has(name)) return;
  let r = null; try { r = await a.log(name); } catch { r = null; }
  const arr = [];
  for (const part of String((r && r.log) || '').split('\u0001').slice(1)) { const i = part.indexOf('\u0002'); if (i > 0) arr.push({ src: part.slice(0, i), text: part.slice(i + 1) }); }
  if (!SBX.logs.has(name)) SBX.logs.set(name, arr);
}
/* Chat gelöscht: dessen Sandboxes brauchen niemanden mehr. „Behalten“ wird respektiert. */
async function sbxChatGone(chatId) {
  const a = sbxApi(); if (!a || !chatId) return 0;
  await sbxRefresh();
  let n = 0;
  for (const s of SBX.list.filter((x) => x.chat === String(chatId).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) && !x.pinned)) { try { const r = await a.remove({ name: s.name, source: 'user' }); if (r && r.ok) n++; } catch { /* egal */ } }
  if (n) await sbxRefresh();
  return n;
}
function sbxInit() {
  const a = sbxApi();
  if (typeof TOOL_LABEL !== 'undefined') TOOL_LABEL.sandbox = 'Sandbox';
  if (!a) return;
  a.onEvent((m) => { if (m.type === 'list') sbxRefreshSoon(); else if (m.type === 'log') sbxLogAdd(m.name, m.src, m.text); });
  sbxCfg();
  sbxDetect(false);
  clearInterval(SBX.timer);
  SBX.timer = setInterval(() => { if (SBX.det && SBX.det.ok && (SBX.list.length || SBX.open)) sbxRefresh(); }, 30000);   // Restzeit bis zum automatischen Löschen aktuell halten
}

/* ───── Freigabe ───── */
function sbxDescribe(act, a) {
  const n = a.name ? ` „${a.name}“` : '';
  switch (act) {
    case 'create': return `${T('Sandbox anlegen')}${n}: ${a.image || 'ubuntu:24.04'}${a.network === 'none' ? ', ' + T('ohne Netzwerk') : ''}${a.ports && a.ports.length ? ', ' + T('Ports') + ' ' + [].concat(a.ports).join(' ') : ''}`;
    case 'exec': return `${T('In der Sandbox ausführen')}${n}: ${String(a.command || '').slice(0, 300)}`;
    case 'copy_in': return `${T('Datei aus dem Workspace in die Sandbox kopieren')}${n}: ${a.local || '?'} → ${a.path || '?'}`;
    case 'copy_out': return `${T('Datei aus der Sandbox in den Workspace kopieren')}${n}: ${a.path || '?'} → ${a.local || '?'}`;
    case 'put': return `${T('Datei in der Sandbox schreiben')}${n}: ${a.path || '?'}`;
    case 'delete': return `${T('Sandbox löschen')}${n}`;
    default: return `${T('Sandbox-Aktion')} ${act}${n}`;
  }
}
/* Liefert '' (erlaubt) oder den Ablehnungstext für die KI. */
async function sbxAsk(tc, act, a, rc, R) {
  const mode = sbxCfg().approval;
  if (mode === 'none' || (typeof permIsAuto === 'function' && permIsAuto(rc))) return '';
  const need = mode === 'all' ? act !== 'list' : ['create', 'copy_in', 'copy_out'].includes(act);
  const key = 'sandbox:' + act;
  if (!need || permHas(key, rc)) return '';
  tlState(tc.id, 'approval');
  const d = await requestApproval(tc, {
    target: sbxDescribe(act, a),
    note: act === 'create' || act === 'exec' ? 'Läuft isoliert in einem Container, nicht auf deinem Rechner. Du siehst alles in der Sandbox-Konsole.' : 'Kopiert Dateien zwischen deinem Workspace und der Sandbox.',
    allowLabel: 'Erlauben', alwaysLabel: 'Immer in diesem Chat erlauben', alwaysTitle: 'Diese Sandbox-Aktion nicht mehr nachfragen', kind: 'tool',
  }, R);
  tlState(tc.id, 'running');
  if (d === 'deny') return 'Der Benutzer hat die Aktion abgelehnt. Frage nach, wie du stattdessen vorgehen sollst.';
  if (d === 'always') permAdd(key, rc);
  return '';
}

/* ───── Werkzeugaufruf ───── */
const sbxNames = () => SBX.list.map((s) => s.short).join(', ') || '–';
const sbxLine = (s) => `${s.short}: ${s.image}, ${s.status}${s.pinned ? ', behalten' : ''}${s.lock ? ', vom Nutzer übernommen' : ''}${s.idleLeft !== null && s.idleLeft !== undefined ? `, wird in ${Math.ceil(s.idleLeft / 60)} min automatisch gelöscht, wenn unbenutzt` : ''}`;

async function sbxRun(tc, base, rc, R) {
  const a = tc.args || {}, act = String(a.action || '').trim(), sb = sbxApi();
  const fail = (m) => ({ ...base, ok: false, content: m });
  const ok = (m) => ({ ...base, ok: true, content: m });
  if (!sbxOn(rc)) return fail('Die Sandbox ist nicht verfügbar (Docker oder Podman fehlt, nicht gestartet oder in den Einstellungen ausgeschaltet).');
  if (!SBX_ACTS.includes(act)) return fail(`Unbekannte action. Erlaubt: ${SBX_ACTS.join(', ')}.`);
  tlHead(tc.id, `> sandbox ${act}${a.name ? ' ' + a.name : ''}${act === 'exec' ? ': ' + String(a.command || '').slice(0, 200) : ''}`);
  const no = await sbxAsk(tc, act, a, rc, R); if (no) return fail(no);
  const name = String(a.name || '').trim();
  let r;
  try {
    if (act === 'list') { await sbxRefresh(); return ok(SBX.list.length ? SBX.list.map(sbxLine).join('\n') : 'Es gibt keine Sandbox. Lege eine an: action=create.'); }
    if (act === 'create') {
      const ports = Array.isArray(a.ports) ? a.ports : String(a.ports || '').split(/[\s,]+/).filter(Boolean);
      r = await sb.create({ name, image: a.image, chat: rc && rc.id, memoryMb: a.memory_mb, cpus: a.cpus, network: a.network, ports });
      if (!r.ok) return fail(r.error || 'Anlegen fehlgeschlagen.');
      SBX.sel = r.name; await sbxRefresh();
      if (sbxCfg().autoOpen) sbxOpen(r.name);
      return ok(`Sandbox „${r.short}“ läuft (Image ${r.image}, ${r.memoryMb} MB, ${r.cpus} CPU, Netzwerk ${r.network === 'none' ? 'aus' : 'an'}${r.ports.length ? ', Ports ' + r.ports.join(' ') : ''}). Arbeitsordner: /work. Nutze action=exec mit name="${r.short}".`);
    }
    if (act === 'start' || act === 'stop') { r = await sb.power({ name, action: act }); await sbxRefresh(); return r.ok ? ok(act === 'start' ? 'Sandbox läuft.' : 'Sandbox ist heruntergefahren. Dateien bleiben erhalten, mit action=start geht es weiter.') : fail(r.error); }
    if (act === 'exec') {
      const id = uid(); R.execId = id;
      const tmo = +a.timeout > 0 ? Math.min(+a.timeout, 3600) : 120;
      tlExec(tc.id, id, tmo);
      r = await sb.exec({ id, name, command: a.command, timeout: tmo, workdir: a.workdir, source: 'ai' }, (m) => tlAppend(tc.id, m.text));
      R.execId = null;
      return { ...base, ok: !!r.ok, content: r.result };
    }
    if (act === 'put') { r = await sb.put({ name, path: a.path, content: a.content, source: 'ai' }); return r.ok ? ok(`Geschrieben: ${a.path} (${r.bytes} Bytes).`) : fail(r.error); }
    if (act === 'get') { r = await sb.get({ name, path: a.path }); return r.ok ? ok(r.content) : fail(r.error); }
    if (act === 'copy_in' || act === 'copy_out') {
      r = await sb.copy({ root: wsRoot(rc), rel: a.local, name, container: a.path, dir: act === 'copy_in' ? 'in' : 'out', source: 'ai' });
      if (r.ok && act === 'copy_out' && typeof renderFilePanel === 'function') { try { const p = renderFilePanel(); if (p && p.catch) p.catch(() => {}); } catch { /* Anzeige nur */ } }
      return r.ok ? ok(act === 'copy_in' ? 'In die Sandbox kopiert.' : 'In den Workspace kopiert.') : fail(r.error);
    }
    if (act === 'update') { r = await sb.update({ name, memoryMb: a.memory_mb, cpus: a.cpus }); await sbxRefresh(); return r.ok ? ok('Grenzen geändert.') : fail(r.error); }
    if (act === 'delete') { r = await sb.remove({ name, source: 'ai' }); await sbxRefresh(); return r.ok ? ok('Sandbox gelöscht.') : fail(r.error); }
  } catch (e) { return fail('Fehler: ' + (e && e.message || e)); }
  return fail('Unbekannte action.');
}

/* ───── Schwebende Konsole ───── */
function sbxChip() {
  const tb = typeof $ === 'function' ? $('#btn-tools') : null;
  let b = document.querySelector('#btn-sbx');
  const show = !!(tb && sbxApi() && sbxCfg().enabled);   // immer sichtbar (Desktop), damit man sieht, WARUM es nicht geht
  const avail = !!(SBX.det && SBX.det.ok);
  if (!show) { if (b) b.style.display = 'none'; return; }
  if (!b) {
    b = el('button', { id: 'btn-sbx', class: 'chip-btn', title: 'Sandbox-Konsole öffnen oder schließen', 'aria-label': 'Sandbox-Konsole', onclick: () => (SBX.open ? sbxClose() : sbxOpen()) });
    b.innerHTML = (typeof icon === 'function' ? icon('box', 15) : '') + '<span class="sbx-label">Sandbox</span><span class="sbx-badge"></span>';   // wie die anderen Chips der Leiste: Icon, der Text ist dort ausgeblendet
    tb.insertAdjacentElement('afterend', b);
  }
  b.style.display = '';
  b.classList.toggle('off', !avail);
  b.setAttribute('title', T(avail ? 'Sandbox-Konsole öffnen oder schließen' : 'Sandbox nicht verfügbar: Docker oder Podman fehlt oder läuft nicht (Klick für Details)'));
  const run = SBX.list.filter((s) => s.status === 'running').length;
  b.querySelector('.sbx-badge').textContent = avail && SBX.list.length ? String(SBX.list.length) : '';
  b.classList.toggle('on', avail && run > 0);
}
const SBX_SRC = { ai: '[KI] ', user: '[Du] ', sys: '— ', out: '', err: '' };
function sbxOutAppend(e) {
  const out = SBX.panel && SBX.panel.querySelector('.sbx-out'); if (!out) return;
  const near = out.scrollHeight - out.scrollTop - out.clientHeight < 40;
  const txt = (e.src === 'ai' || e.src === 'user' || e.src === 'sys') ? (e.src === 'sys' ? '— ' + T(e.text) : (e.src === 'ai' ? T('[KI]') : T('[Du]')) + ' ' + e.text) + '\n' : e.text;
  const sp = el('span', { class: 'sbx-l sbx-' + e.src }); sp.textContent = txt; sp.setAttribute('data-i18n-off', '');
  out.append(sp);
  while (out.childNodes.length > SBX_LOGCAP) out.removeChild(out.firstChild);
  if (near) out.scrollTop = out.scrollHeight;
}
function sbxOutFill() {
  const out = SBX.panel && SBX.panel.querySelector('.sbx-out'); if (!out) return;
  out.textContent = '';
  if (!(SBX.det && SBX.det.ok)) {   // Docker/Podman fehlt oder läuft nicht: sagen, was zu tun ist
    out.append(el('div', { class: 'fhint', text: SBX.det ? sbxStatusText(SBX.det) : 'Wird geprüft …' }),
      el('button', { class: 'btn sm', style: { marginTop: '8px' }, text: 'Erneut prüfen', onclick: async () => { await sbxDetect(true); sbxOutFill(); } }));
    return;
  }
  const l = SBX.logs.get(SBX.sel) || [];
  if (!SBX.sel) { out.append(el('div', { class: 'fhint', text: 'Noch keine Sandbox. Sobald die KI eine anlegt, erscheint hier ihre Konsole.' })); return; }
  for (const e of l) sbxOutAppend(e);
  out.scrollTop = out.scrollHeight;
}
function sbxCur() { return SBX.list.find((s) => s.name === SBX.sel) || null; }
function sbxPanelBuild() {
  const sel = el('select', { class: 'sbx-sel', 'aria-label': 'Sandbox wählen' });
  sel.addEventListener('change', async () => { SBX.sel = sel.value; await sbxLoadLog(SBX.sel); sbxOutFill(); sbxPanelPaint(); });
  const btn = (cls, text, title, fn) => el('button', { class: 'btn sm ' + cls, text, title, onclick: fn });
  const power = btn('sbx-power', 'Herunterfahren', 'Sandbox herunterfahren oder hochfahren (Dateien bleiben erhalten)', async () => { const s = sbxCur(); if (!s) return; await sbxApi().power({ name: s.name, action: s.status === 'running' ? 'stop' : 'start' }); sbxRefresh(); });
  const stop = btn('sbx-stop', 'Stopp', 'Laufenden Befehl abbrechen', async () => { const s = sbxCur(); if (s) await sbxApi().stop({ name: s.name }); });
  const lock = btn('sbx-lock', 'Übernehmen', 'Du übernimmst: Befehle der KI in dieser Sandbox werden abgewiesen, bis du sie zurückgibst', async () => { const s = sbxCur(); if (!s) return; await sbxApi().lock({ name: s.name, on: !s.lock }); sbxRefresh(); });
  const pin = btn('sbx-pin', 'Behalten', 'Nicht automatisch löschen und der KI das Löschen verbieten', async () => { const s = sbxCur(); if (!s) return; await sbxApi().pin({ name: s.name, on: !s.pinned }); sbxRefresh(); });
  const del = btn('sbx-del danger', 'Löschen', 'Sandbox mit allen Dateien löschen', async () => { const s = sbxCur(); if (!s) return; if (await confirmModal('Sandbox löschen', `„${s.short}“ wird mit allen Dateien gelöscht.`, { okLabel: 'Löschen', danger: true })) { await sbxApi().remove({ name: s.name, source: 'user' }); sbxRefresh(); } });
  const copy = btn('sbx-copy', 'Shell-Befehl kopieren', 'Kopiert den Befehl für eine echte Shell im Terminal (docker exec -it …)', async () => { const s = sbxCur(); if (!s) return; const bin = (SBX.det && SBX.det.bin) || 'docker'; try { await navigator.clipboard.writeText(`${bin} exec -it ${s.name} sh`); toast('Befehl kopiert. Im Terminal einfügen.', 3000); } catch { toast(`${bin} exec -it ${s.name} sh`, 8000); } });
  const clear = btn('sbx-clear', 'Leeren', 'Konsolenanzeige leeren (die Sandbox bleibt)', () => { if (SBX.sel) SBX.logs.set(SBX.sel, []); sbxOutFill(); });
  const x = el('button', { class: 'icon-btn sbx-x', html: typeof icon === 'function' ? icon('x') : '×', title: 'Schließen', onclick: () => sbxClose() });
  const input = el('input', { type: 'text', class: 'sbx-in', placeholder: 'Befehl in der Sandbox ausführen …', 'aria-label': 'Befehl in der Sandbox' });
  const run = async () => {
    const s = sbxCur(), cmd = input.value.trim(); if (!s || !cmd) return;
    input.value = '';
    await sbxApi().exec({ id: uid(), name: s.name, command: cmd, timeout: 300, source: 'user' }, () => {});
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  const go = btn('primary sbx-run', 'Ausführen', 'Befehl ausführen (nicht interaktiv, Zeitlimit 5 Minuten)', run);
  const info = el('div', { class: 'fhint sbx-info' });
  const p = el('div', { id: 'sbx-panel', class: 'sbx-panel', role: 'dialog', 'aria-label': 'Sandbox-Konsole' },
    el('div', { class: 'sbx-head' }, el('b', { text: 'Sandbox-Konsole' }), sel, el('span', { class: 'sbx-state' }), x),
    el('div', { class: 'sbx-bar' }, power, stop, lock, pin, del, copy, clear),
    el('div', { class: 'sbx-out', tabindex: '0' }),
    el('div', { class: 'sbx-foot' }, input, go), info);
  document.body.append(p);
  return p;
}
function sbxPanelPaint() {
  const p = SBX.panel; if (!p) return;
  const sel = p.querySelector('.sbx-sel');
  sel.textContent = '';
  for (const s of SBX.list) sel.append(el('option', { value: s.name, text: s.short }));
  sel.value = SBX.sel; sel.style.display = SBX.list.length ? '' : 'none';
  const s = sbxCur();
  const st = p.querySelector('.sbx-state');
  st.textContent = !s ? (SBX.sel ? T('gelöscht') : '') : (s.status === 'running' ? T('läuft') : s.status === 'stopped' ? T('heruntergefahren') : s.status === 'creating' ? T('wird angelegt …') : s.status) + (s.busy ? ' · ' + T('Befehl läuft') : '');
  st.className = 'sbx-state ' + (s ? s.status : '');
  for (const b of p.querySelectorAll('.sbx-bar button, .sbx-foot button, .sbx-in')) b.disabled = !s;
  if (s) {
    p.querySelector('.sbx-power').textContent = T(s.status === 'running' ? 'Herunterfahren' : 'Hochfahren');
    p.querySelector('.sbx-stop').disabled = !s.busy;
    p.querySelector('.sbx-lock').textContent = T(s.lock ? 'Zurückgeben' : 'Übernehmen');
    p.querySelector('.sbx-pin').textContent = T(s.pinned ? 'Nicht behalten' : 'Behalten');
    p.querySelector('.sbx-run').disabled = s.status !== 'running'; p.querySelector('.sbx-in').disabled = s.status !== 'running';
  }
  const info = p.querySelector('.sbx-info');
  info.textContent = !s ? '' : s.lock ? T('Du hast übernommen: Befehle der KI werden abgewiesen.') : s.pinned ? T('Wird nicht automatisch gelöscht (behalten).') : s.idleLeft === null || s.idleLeft === undefined ? T('Automatisches Löschen aus oder Befehl läuft.') : T(`Automatisch gelöscht in ${Math.max(1, Math.ceil(s.idleLeft / 60))} min, wenn unbenutzt`);
}
async function sbxOpen(name) {
  if (!SBX.panel) SBX.panel = sbxPanelBuild();
  if (name) SBX.sel = name;
  if (!SBX.sel && SBX.list.length) SBX.sel = SBX.list[SBX.list.length - 1].name;
  SBX.open = true; SBX.panel.classList.add('open');
  if (SBX.sel && SBX.det && SBX.det.ok) await sbxLoadLog(SBX.sel);
  sbxPanelPaint(); sbxOutFill();
}
function sbxClose() { SBX.open = false; if (SBX.panel) SBX.panel.classList.remove('open'); }

/* ───── Einstellungen ───── */
function sbxStatusText(d) {
  if (!d) return T('Wird geprüft …');
  if (d.ok) return `${d.bin === 'podman' ? 'Podman' : 'Docker'}${d.version ? ' ' + d.version : ''} ` + T('gefunden, der Dienst läuft.');
  if (d.reason === 'daemon') return T('Docker/Podman ist installiert, der Dienst läuft aber nicht. Starte Docker Desktop (oder den Podman-Dienst) und prüfe erneut.');
  if (d.reason === 'missing') return T('Weder Docker noch Podman gefunden. Installiere Docker Desktop (Windows, macOS) oder Docker/Podman (Linux), starte es und prüfe erneut.');
  return T('Prüfung fehlgeschlagen.') + ' ' + (d.message || '');
}
function sandboxSection() {
  const wrap = el('div', {});
  const c = sbxCfg();
  const sw = (key, extra) => { const i = el('input', { type: 'checkbox' }); i.checked = !!c[key]; i.addEventListener('change', () => { c[key] = i.checked; changed(); sbxPush(); if (extra) extra(); sbxPaint(); }); return el('label', { class: 'switch' }, i, el('span')); };
  const num = (key, min, max, step) => { const i = el('input', { type: 'number', min, max, step: step || 1, value: c[key] }); i.addEventListener('input', () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { c[key] = Math.min(max, Math.max(min, v)); changed(); sbxPush(); } }); return i; };
  const status = el('div', { class: 'fhint sbx-status' });
  const recheck = el('button', { class: 'btn sm', text: 'Erneut prüfen', onclick: async () => { status.textContent = T('Wird geprüft …'); await sbxDetect(true); } });
  const listBox = el('div', { class: 'skill-list' });
  const paint = () => {
    status.textContent = sbxApi() ? sbxStatusText(SBX.det) : T('Nur in der Desktop-Fassung verfügbar.');
    listBox.textContent = '';
    if (!SBX.list.length) listBox.append(el('div', { class: 'fhint', text: 'Keine Sandbox vorhanden.' }));
    for (const s of SBX.list) {
      listBox.append(el('div', { class: 'skill-row' },
        el('div', { class: 'skill-main' }, el('b', { text: s.short }), el('div', { class: 'fhint' }, `${s.image} · `, el('span', { text: s.status === 'running' ? 'läuft' : s.status === 'stopped' ? 'heruntergefahren' : s.status }), s.pinned ? ' · ' : '', s.pinned ? el('span', { text: 'behalten' }) : null)),
        el('button', { class: 'btn sm', text: 'Konsole', onclick: () => sbxOpen(s.name) }),
        el('button', { class: 'btn sm', text: s.status === 'running' ? 'Herunterfahren' : 'Hochfahren', onclick: async () => { await sbxApi().power({ name: s.name, action: s.status === 'running' ? 'stop' : 'start' }); sbxRefresh(); } }),
        el('button', { class: 'btn sm danger', text: 'Löschen', onclick: async () => { if (await confirmModal('Sandbox löschen', `„${s.short}“ wird mit allen Dateien gelöscht.`, { okLabel: 'Löschen', danger: true })) { await sbxApi().remove({ name: s.name, source: 'user' }); sbxRefresh(); } } })));
    }
    delAll.disabled = !SBX.list.length;
  };
  const delAll = el('button', { class: 'btn sm danger', text: 'Alle Sandboxes löschen', onclick: async () => { if (await confirmModal('Alle Sandboxes löschen', 'Alle Sandboxes werden mit allen Dateien gelöscht, auch die auf „behalten“ gestellten.', { okLabel: 'Alle löschen', danger: true })) { const r = await sbxApi().removeAll(); toast(T(`${(r && r.removed) || 0} Sandbox(es) gelöscht.`), 3000); sbxRefresh(); } } });
  const appr = el('select', {}, ['files', 'all', 'none'].map((v) => el('option', { value: v, text: v === 'files' ? 'Nur Anlegen und Dateien kopieren' : v === 'all' ? 'Jede Aktion' : 'Nie fragen (nur Konsole)' })));
  appr.value = c.approval; appr.addEventListener('change', () => { c.approval = appr.value; changed(); });
  wrap.append(
    frow('Sandbox verwenden', 'Die KI darf Container als Testumgebung anlegen (Docker oder Podman nötig). Sie ist von deinem Rechner getrennt, du siehst alles in der Konsole und kannst eingreifen. Das Werkzeug kostet nur Prompt-Platz, wenn es verfügbar ist.', sw('enabled')),
    frow('Status', 'Docker oder Podman muss installiert sein und laufen.', el('div', { class: 'row-gap' }, status, recheck)),
    frow('Nachfragen', 'Wann du die Aktionen der KI freigeben musst. Befehle IN der Sandbox laufen isoliert und brauchen standardmäßig keine Freigabe. Im autonomen Modus oder bei „Alle Befehle erlaubt“ wird nie gefragt.', appr),
    frow('Automatisch löschen nach (Minuten)', 'Eine Sandbox, die weder die KI noch du benutzt, wird nach dieser Zeit gelöscht. 0 = nie. „Behalten“ in der Konsole nimmt eine Sandbox aus.', num('idleDeleteMin', 0, 10080)),
    frow('Beim Beenden der App löschen', 'Entfernt alle Sandboxes beim Schließen der LLM Box (außer behaltene), damit keine Container liegen bleiben.', sw('deleteOnQuit')),
    frow('Höchstzahl gleichzeitiger Sandboxes', 'Schützt vor Containern, die sich ansammeln.', num('maxSandboxes', 1, 10)),
    frow('Arbeitsspeicher je Sandbox (MB)', 'Vorgabe für neue Sandboxes. Die KI kann beim Anlegen weniger oder mehr verlangen (bis 32768).', num('memoryMb', 128, 32768, 128)),
    frow('CPUs je Sandbox', 'Vorgabe für neue Sandboxes.', num('cpus', 0.1, 32, 0.5)),
    frow('Konsole automatisch öffnen', 'Zeigt die Sandbox-Konsole, sobald die KI eine Sandbox anlegt.', sw('autoOpen')),
    el('div', { class: 'row-gap', style: { padding: '8px 0' } }, delAll),
    listBox,
    el('div', { class: 'fhint', style: { paddingBottom: '6px' }, text: 'Hinweis: Eine Sandbox schützt deinen Rechner, ist aber kein Tresor. Mit Netzwerk kann Code darin Daten verschicken, die du hineinkopierst. Kopiere keine Geheimnisse hinein und nimm für riskante Tests das Netzwerk weg (network: none).' }));
  SBX.paint = () => { if (wrap.isConnected) paint(); else SBX.paint = null; };
  paint();
  if (sbxApi() && !SBX.det) sbxDetect(false);
  return wrap;
}
