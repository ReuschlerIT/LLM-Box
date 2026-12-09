'use strict';
/* ═════════════ V94: KI-Console ═════════════
   Knopf „Console“ in der oberen Leiste. Zeigt ALLE Befehle, die die KI auf diesem Rechner startet (run_command in
   PowerShell/cmd/sh, install_tool, Sandbox-exec), live mit Ausgabe, und lässt dich eingreifen:
   - Eingabe an das laufende Programm senden (stdin), Eingabe schließen (EOF)
   - Zeitlimit verlängern, Befehl stoppen
   - Hinweis an die KI: wird an das Ergebnis des Befehls angehängt, die KI liest ihn mit
   - eigene Befehle im Workspace ausführen (nur in der Console sichtbar, nicht im Chat)
   Die Prozesse verwaltet main.js (conHub). */

ICONS.terminal = '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>';
const KC = { open: false, panel: null, jobs: new Map(), order: [], sel: '', follow: true, keepInput: false, tick: null };
const KC_KIND = { powershell: 'PowerShell', cmd: 'cmd', sh: 'sh', sandbox: 'Sandbox' };
const KC_STATE = { running: 'läuft', ok: 'fertig', fail: 'Fehler', aborted: 'gestoppt', timeout: 'Zeitlimit', error: 'Startfehler' };

function kcCfg() {
  if (!S.settings.console) S.settings.console = {};
  const c = S.settings.console;
  if (c.keepInput === undefined) c.keepInput = false;
  if (c.autoOpen === undefined) c.autoOpen = false;
  if (!['float', 'bottom', 'right', 'left'].includes(c.dock)) c.dock = 'float';
  if (!(+c.h > 0)) c.h = 320;
  if (!(+c.w > 0)) c.w = 440;
  if (c.shell === undefined) c.shell = /Win/i.test(navigator.platform || '') ? 'powershell' : 'cmd';
  return c;
}
function kcSave() { if (typeof saveSettings === 'function') saveSettings(); }
const kcRunning = () => [...KC.jobs.values()].filter((j) => j.status === 'running');
const kcDur = (j) => {
  const s = Math.max(0, Math.round(((j.end || Date.now()) - j.start) / 1000));
  return s < 60 ? s + ' s' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' min';
};

async function kcInit() {
  const api = window.api && window.api.console;
  const b = $('#btn-console');
  if (!b) return;
  b.innerHTML = icon('terminal', 18) + '<span class="kc-label">Console</span><span class="kc-badge"></span>';
  b.addEventListener('click', () => (KC.open ? kcClose() : kcOpen()));
  if (!api) { b.style.display = 'none'; return; }
  const c = kcCfg();
  KC.keepInput = !!c.keepInput;
  try { await api.keepInput(KC.keepInput); } catch {}
  try {
    const l = await api.list();
    for (const j of l.jobs || []) { KC.jobs.set(j.id, j); KC.order.push(j.id); }
  } catch {}
  api.onEvent(kcOnEvent);
  document.addEventListener('keydown', (e) => {   // Strg+Umschalt+K öffnet/schließt die Console
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'K' || e.key === 'k')) { e.preventDefault(); KC.open ? kcClose() : kcOpen(); }
  });
  kcChip();
  if (c.dock !== 'float' && c.open) kcOpen();   // angedockt und beim Beenden offen: wieder zeigen
}

function kcOnEvent(m) {
  if (m.type === 'start') {
    KC.jobs.set(m.job.id, m.job); KC.order.push(m.job.id);
    while (KC.order.length > 80) { const old = KC.order.shift(); const j = KC.jobs.get(old); if (j && j.status === 'running') { KC.order.push(old); break; } KC.jobs.delete(old); }
    const cur = KC.jobs.get(KC.sel);
    if (KC.follow && (!cur || cur.status !== 'running' || m.job.source === 'user')) KC.sel = m.job.id;
    if (!KC.open && kcCfg().autoOpen && m.job.source === 'ai') kcOpen(m.job.id);
    kcPaint(true);
  } else if (m.type === 'data') {
    const j = KC.jobs.get(m.id); if (!j) return;
    j.out = (j.out || '') + m.text;
    if (j.out.length > 300000) { j.out = j.out.slice(-240000); j.cut = true; }
    if (KC.open && KC.sel === m.id) kcOutAppend(m.text, '');
  } else if (m.type === 'echo') {
    const j = KC.jobs.get(m.id); if (!j) return;
    const t = '› ' + m.text + '\n';
    j.out = (j.out || '') + '\u0001' + t + '\u0002';   // als Nutzereingabe markiert (für die Färbung beim Neuzeichnen)
    if (KC.open && KC.sel === m.id) kcOutAppend(t, 'kc-echo');
  } else if (m.type === 'end' || m.type === 'update') {
    const old = KC.jobs.get(m.job.id);
    const j = { ...m.job, out: old ? old.out : m.job.out };
    KC.jobs.set(j.id, j);
    if (!old) KC.order.push(j.id);
    kcPaint(false);
  }
  kcChip();
}

function kcChip() {
  const b = $('#btn-console'); if (!b) return;
  const n = kcRunning().length;
  const bd = b.querySelector('.kc-badge'); if (bd) bd.textContent = n ? String(n) : '';
  b.classList.toggle('kc-live', n > 0);
  b.classList.toggle('on', KC.open);
  b.title = T(n ? `KI-Console: ${n} Befehl(e) laufen gerade (Strg+Umschalt+K)` : 'KI-Console: alle Befehle der KI live ansehen und eingreifen (Strg+Umschalt+K)');
  if (KC.tick && !n && !KC.open) { clearInterval(KC.tick); KC.tick = null; }
  if (!KC.tick && (n || KC.open)) KC.tick = setInterval(() => { if (KC.open) kcPaintTimes(); }, 1000);
}

/* ───── Fenster ───── */
function kcBuild() {
  const btn = (cls, text, title, fn) => el('button', { class: 'btn sm ' + cls, text, title, onclick: fn });
  const keep = el('input', { type: 'checkbox', class: 'kc-keep' });
  keep.checked = KC.keepInput;
  keep.addEventListener('change', async () => { KC.keepInput = keep.checked; kcCfg().keepInput = keep.checked; kcSave(); try { await api.console.keepInput(keep.checked); } catch {} kcPaint(false); });
  const auto = el('input', { type: 'checkbox', class: 'kc-auto' });
  auto.checked = !!kcCfg().autoOpen;
  auto.addEventListener('change', () => { kcCfg().autoOpen = auto.checked; kcSave(); });
  const x = el('button', { class: 'icon-btn kc-x', html: icon('x'), title: 'Schließen (Strg+Umschalt+K)', onclick: () => kcClose() });
  const dock = el('select', { class: 'kc-dock', title: 'Wo die Console erscheint: als schwebendes Fenster oder fest angedockt', 'aria-label': 'Position der Console' },
    el('option', { value: 'float', text: 'Schwebend' }), el('option', { value: 'bottom', text: 'Unten andocken' }),
    el('option', { value: 'right', text: 'Rechts andocken' }), el('option', { value: 'left', text: 'Links andocken' }));
  dock.value = kcCfg().dock;
  dock.addEventListener('change', () => { kcCfg().dock = dock.value; kcCfg().open = dock.value !== 'float'; kcSave(); kcPlace(); });
  const grow = el('button', { class: 'icon-btn kc-grow', html: icon('panel'), title: 'Größer / kleiner', onclick: () => KC.panel.classList.toggle('big') });

  const stop = btn('danger kc-stop', 'Stopp', 'Befehl sofort beenden (mit allen Unterprozessen). Die KI erfährt, dass du abgebrochen hast.', async () => { if (KC.sel) await api.console.kill(KC.sel); });
  const ext1 = btn('kc-ext', '+1 min', 'Zeitlimit um 1 Minute verlängern', () => kcExtend(60));
  const ext10 = btn('kc-ext', '+10 min', 'Zeitlimit um 10 Minuten verlängern', () => kcExtend(600));
  const eof = btn('kc-eof', 'Eingabe schließen', 'Sendet „Ende der Eingabe“ (wie Strg+Z/Strg+D). Viele Programme beenden dann ihre Rückfrage.', async () => { if (KC.sel) await api.console.eof(KC.sel); });
  const copy = btn('kc-copy', 'Ausgabe kopieren', 'Befehl und Ausgabe in die Zwischenablage', async () => {
    const j = KC.jobs.get(KC.sel); if (!j) return;
    try { await navigator.clipboard.writeText(j.command + '\n\n' + kcPlain(j.out || '')); toast('Kopiert.'); } catch { toast('Kopieren nicht möglich.'); }
  });
  const clear = btn('kc-clear', 'Erledigte entfernen', 'Fertige Befehle aus der Liste nehmen (laufende bleiben)', async () => {
    await api.console.clear();
    for (const [k, v] of KC.jobs) if (v.status !== 'running') KC.jobs.delete(k);
    KC.order = KC.order.filter((k) => KC.jobs.has(k));
    if (!KC.jobs.has(KC.sel)) KC.sel = KC.order[KC.order.length - 1] || '';
    kcPaint(true);
  });

  const inp = el('input', { type: 'text', class: 'kc-in', placeholder: 'Eingabe an das laufende Programm (Enter sendet) …', 'aria-label': 'Eingabe an das Programm' });
  const send = async () => {
    const j = KC.jobs.get(KC.sel); if (!j) return;
    const r = await api.console.input(j.id, inp.value, true);
    if (r && r.ok) inp.value = ''; else toast(T((r && r.error) || 'Senden nicht möglich.'), 5000);
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  const bSend = btn('primary kc-send', 'Senden', 'Text + Zeilenumbruch an das Programm (stdin)', send);

  const note = el('input', { type: 'text', class: 'kc-note', placeholder: 'Hinweis an die KI zu diesem Befehl (wird an das Ergebnis angehängt) …', 'aria-label': 'Hinweis an die KI' });
  const addNote = async () => {
    const j = KC.jobs.get(KC.sel); const t = note.value.trim(); if (!j || !t) return;
    const r = await api.console.note(j.id, t);
    if (r && r.ok) { note.value = ''; toast('Hinweis wird der KI mit dem Ergebnis übergeben.'); } else toast(T((r && r.error) || 'Nicht möglich.'), 5000);
  };
  note.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addNote(); } });
  const bNote = btn('kc-addnote', 'An KI', 'Hinweis anhängen: Die KI liest ihn zusammen mit der Ausgabe, sobald der Befehl fertig ist', addNote);

  const shSel = el('select', { class: 'kc-shell', 'aria-label': 'Shell' },
    el('option', { value: 'powershell', text: 'PowerShell' }), el('option', { value: 'cmd', text: /Win/i.test(navigator.platform || '') ? 'cmd' : 'sh' }));
  shSel.value = kcCfg().shell;
  shSel.addEventListener('change', () => { kcCfg().shell = shSel.value; kcSave(); });
  const own = el('input', { type: 'text', class: 'kc-own', placeholder: 'Eigenen Befehl im Workspace ausführen …', 'aria-label': 'Eigener Befehl' });
  const runOwn = async () => {
    const cmd = own.value.trim(); if (!cmd) return;
    const root = typeof wsRoot === 'function' ? wsRoot(S.chat) : '';
    const r = await api.console.run({ root, command: cmd, shell: shSel.value, timeout: 600 });
    if (r && r.ok) { own.value = ''; KC.sel = r.id; } else toast(T((r && r.error) || 'Start nicht möglich.'), 5000);
  };
  own.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runOwn(); } });
  const bOwn = btn('kc-runown', 'Ausführen', 'Läuft mit deinen Rechten im Workspace-Ordner (ohne Workspace: im Benutzerordner), Zeitlimit 10 Minuten. Die KI sieht das Ergebnis nicht.', runOwn);

  const p = el('div', { id: 'kc-panel', class: 'kc-panel', role: 'dialog', 'aria-label': 'KI-Console' },
    el('div', { class: 'kc-head' },
      el('span', { class: 'kc-title', html: icon('terminal', 15) + '<b>KI-Console</b>' }),
      el('span', { class: 'kc-count' }),
      el('span', { class: 'sv-spacer', style: { flex: '1' } }),
      el('label', { class: 'kc-opt', title: 'Wenn an: Neue Befehle der KI behalten ihre Eingabe (stdin) offen, damit du hier antworten kannst. Achtung: Ein Programm, das auf Eingabe wartet, wartet dann wirklich (bis du antwortest, „Eingabe schließen“ drückst oder das Zeitlimit greift). Wenn aus: wie bisher, Programme bekommen sofort „Ende der Eingabe“.' }, keep, el('span', { text: 'Eingabe offen halten' })),
      el('label', { class: 'kc-opt', title: 'Öffnet die Console, sobald die KI einen Befehl startet.' }, auto, el('span', { text: 'Automatisch öffnen' })),
      dock, grow, x),
    el('div', { class: 'kc-resize', title: 'Ziehen ändert die Größe' }),
    el('div', { class: 'kc-body' },
      el('div', { class: 'kc-list', role: 'listbox', 'aria-label': 'Befehle' }),
      el('div', { class: 'kc-main' },
        el('div', { class: 'kc-cmd', 'data-i18n-off': '' }),
        el('div', { class: 'kc-meta' }),
        el('div', { class: 'kc-bar' }, stop, ext1, ext10, eof, copy, clear),
        el('div', { class: 'kc-out', tabindex: '0', 'data-i18n-off': '' }),
        el('div', { class: 'kc-row kc-inrow' }, inp, bSend),
        el('div', { class: 'kc-row' }, note, bNote),
        el('div', { class: 'kc-notes' }))),
    el('div', { class: 'kc-row kc-ownrow' }, shSel, own, bOwn));
  document.body.append(p);
  kcResizer(p.querySelector('.kc-resize'));
  return p;
}

/* ───── Andocken: schwebend, unten (zwischen Chat und Eingabefeld), rechts oder links ───── */
function kcPlace() {
  const p = KC.panel; if (!p) return;
  const c = kcCfg(), mode = c.dock;
  p.classList.remove('dock-float', 'dock-bottom', 'dock-right', 'dock-left', 'docked', 'big');
  p.classList.add('dock-' + mode);
  if (mode !== 'float') p.classList.add('docked');
  const main = $('#main'), layout = $('#layout');
  if (mode === 'bottom' && main) main.insertBefore(p, $('#composer-wrap'));
  else if (mode === 'right' && layout) layout.insertBefore(p, $('#filepanel'));
  else if (mode === 'left' && layout) layout.insertBefore(p, main);
  else document.body.append(p);
  p.style.setProperty('--kc-h', c.h + 'px');
  p.style.setProperty('--kc-w', c.w + 'px');
  const d = p.querySelector('.kc-dock'); if (d) d.value = mode;
  window.dispatchEvent(new Event('resize'));   // Leisten und Chat neu vermessen lassen
  const out = p.querySelector('.kc-out'); if (out) requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });   // Verschieben im DOM setzt die Scrollposition zurück
}
function kcResizer(h) {
  h.addEventListener('pointerdown', (e) => {
    const c = kcCfg(); if (c.dock === 'float') return;
    e.preventDefault(); h.setPointerCapture(e.pointerId);
    const p = KC.panel, x0 = e.clientX, y0 = e.clientY, h0 = p.offsetHeight, w0 = p.offsetWidth;
    const main = $('#main');
    const move = (ev) => {
      if (c.dock === 'bottom') c.h = Math.round(Math.max(140, Math.min((main ? main.clientHeight : innerHeight) - 220, h0 + (y0 - ev.clientY))));
      else c.w = Math.round(Math.max(300, Math.min(innerWidth * 0.6, w0 + (c.dock === 'right' ? x0 - ev.clientX : ev.clientX - x0))));
      p.style.setProperty('--kc-h', c.h + 'px'); p.style.setProperty('--kc-w', c.w + 'px');
    };
    const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); kcSave(); window.dispatchEvent(new Event('resize')); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
  });
}

function kcOpen(id) {
  if (!KC.panel) KC.panel = kcBuild();
  if (id) KC.sel = id;
  if (!KC.sel || !KC.jobs.has(KC.sel)) KC.sel = kcRunning().map((j) => j.id).pop() || KC.order[KC.order.length - 1] || '';
  kcPlace();
  KC.open = true; KC.panel.classList.add('open');
  if (kcCfg().dock !== 'float' && !kcCfg().open) { kcCfg().open = true; kcSave(); }
  kcPaint(true); kcChip();
  window.dispatchEvent(new Event('resize'));
}
function kcClose() {
  KC.open = false; if (KC.panel) KC.panel.classList.remove('open');
  if (kcCfg().open) { kcCfg().open = false; kcSave(); }
  kcChip(); window.dispatchEvent(new Event('resize'));
}

async function kcExtend(sec) {
  if (!KC.sel) return;
  const r = await api.console.extend(KC.sel, sec);
  if (!(r && r.ok)) toast('Verlängern nicht möglich (Befehl fertig oder ohne Zeitlimit).');
}

const kcPlain = (s) => String(s).replace(/[\u0001\u0002]/g, '');
// ANSI-Farbcodes und Steuerzeichen entfernen; \r (Fortschrittsbalken) überschreibt die Zeile
function kcClean(s) { return String(s).replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '').replace(/\r\n/g, '\n'); }

function kcOutAppend(text, cls) {
  const out = KC.panel && KC.panel.querySelector('.kc-out'); if (!out) return;
  const near = out.scrollHeight - out.scrollTop - out.clientHeight < 40;
  let t = kcClean(text);
  // \r ohne \n: letzte Zeile ersetzen (Fortschritt von pip, winget …)
  if (t.includes('\r')) {
    const parts = t.split('\r');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) { const last = out.lastChild; if (last && last.nodeType === 3) { const v = last.nodeValue; const k = v.lastIndexOf('\n'); last.nodeValue = k >= 0 ? v.slice(0, k + 1) : ''; } }
      if (parts[i]) kcOutNode(out, parts[i], cls);
    }
  } else kcOutNode(out, t, cls);
  while (out.childNodes.length > 4000) out.removeChild(out.firstChild);
  if (near) out.scrollTop = out.scrollHeight;
}
function kcOutNode(out, t, cls) {
  if (cls) { const sp = el('span', { class: cls }); sp.textContent = t; out.append(sp); return; }
  const last = out.lastChild;
  if (last && last.nodeType === 3 && last.nodeValue.length < 20000) last.nodeValue += t; else out.append(document.createTextNode(t));
}
function kcOutFill() {
  const out = KC.panel.querySelector('.kc-out');
  out.textContent = '';
  const j = KC.jobs.get(KC.sel);
  if (!j) { out.append(el('div', { class: 'kc-empty', text: T('Noch keine Befehle. Sobald die KI etwas in PowerShell, cmd oder der Sandbox ausführt, erscheint es hier live.') })); return; }
  if (j.cut) kcOutAppend('[… ältere Ausgabe gekürzt …]\n', 'kc-sys');
  const s = j.out || '';
  const re = /\u0001([\s\S]*?)\u0002/g; let i = 0, m;
  while ((m = re.exec(s))) { if (m.index > i) kcOutAppend(s.slice(i, m.index), ''); kcOutAppend(m[1], 'kc-echo'); i = re.lastIndex; }
  if (i < s.length) kcOutAppend(s.slice(i), '');
  if (j.status !== 'running') kcOutAppend(`\n— ${T(KC_STATE[j.status] || j.status)}${j.code !== null && j.code !== undefined ? ' · Exit-Code ' + j.code : ''} · ${kcDur(j)}\n`, 'kc-sys');
  out.scrollTop = out.scrollHeight;
}

function kcPaint(full) {
  if (!KC.open || !KC.panel) return;
  const p = KC.panel;
  p.querySelector('.kc-keep').checked = KC.keepInput;
  const run = kcRunning().length;
  p.querySelector('.kc-count').textContent = run ? T(`${run} läuft`) : T('nichts aktiv');
  p.querySelector('.kc-count').classList.toggle('live', run > 0);
  // Liste
  const list = p.querySelector('.kc-list');
  list.textContent = '';
  const ids = [...KC.order].reverse().filter((k) => KC.jobs.has(k));
  if (!ids.length) list.append(el('div', { class: 'kc-empty', text: T('Leer') }));
  for (const k of ids) {
    const j = KC.jobs.get(k);
    const it = el('div', { class: 'kc-item ' + j.status + (k === KC.sel ? ' sel' : ''), role: 'option', tabindex: '0', title: j.command, onclick: () => { KC.sel = k; KC.follow = j.status === 'running'; kcPaint(true); } },
      el('span', { class: 'kc-dot' }),
      el('span', { class: 'kc-src ' + j.source, text: j.source === 'user' ? T('Du') : T('KI') }),
      el('span', { class: 'kc-kind', text: KC_KIND[j.kind] || j.kind }),
      el('span', { class: 'kc-time', 'data-id': k, text: kcDur(j) }));
    const c = el('div', { class: 'kc-line', 'data-i18n-off': '' }); c.textContent = j.command.split('\n')[0].slice(0, 140);
    it.append(c);
    it.addEventListener('keydown', (e) => { if (e.key === 'Enter') it.click(); });
    list.append(it);
  }
  // Auswahl
  const j = KC.jobs.get(KC.sel);
  const cmd = p.querySelector('.kc-cmd');
  cmd.textContent = j ? (j.kind === 'powershell' ? 'PS> ' : j.kind === 'sandbox' ? '$ ' : '> ') + j.command : '';
  kcPaintTimes();
  const runningSel = !!(j && j.status === 'running');
  p.querySelector('.kc-stop').disabled = !runningSel;
  for (const b of p.querySelectorAll('.kc-ext')) b.disabled = !(runningSel && j.canExtend);
  p.querySelector('.kc-eof').disabled = !(runningSel && j.stdinOpen);
  p.querySelector('.kc-copy').disabled = !j;
  const inp = p.querySelector('.kc-in');
  const inOk = runningSel && j.stdinOpen;
  inp.disabled = !inOk; p.querySelector('.kc-send').disabled = !inOk;
  inp.placeholder = T(inOk ? 'Eingabe an das laufende Programm (Enter sendet) …'
    : !runningSel ? 'Kein laufender Befehl ausgewählt'
    : j.kind === 'sandbox' ? 'Sandbox-Befehle nehmen keine Eingabe an (Stopp und Hinweis gehen)'
    : 'Eingabe geschlossen. „Eingabe offen halten“ einschalten, gilt ab dem nächsten Befehl.');
  const note = p.querySelector('.kc-note');
  note.disabled = !runningSel; p.querySelector('.kc-addnote').disabled = !runningSel;
  const notes = p.querySelector('.kc-notes');
  notes.textContent = '';
  if (j && j.notes && j.notes.length) for (const n of j.notes) { const d = el('div', { class: 'kc-noteitem' }); d.textContent = '✎ ' + n; d.setAttribute('data-i18n-off', ''); notes.append(d); }
  if (full) kcOutFill();
  if (j && j.status !== 'running') {
    const out = p.querySelector('.kc-out');
    if (out.dataset.endFor !== j.id) { out.dataset.endFor = j.id; if (!full) kcOutAppend(`\n— ${T(KC_STATE[j.status] || j.status)}${j.code !== null && j.code !== undefined ? ' · Exit-Code ' + j.code : ''} · ${kcDur(j)}\n`, 'kc-sys'); }
  } else p.querySelector('.kc-out').dataset.endFor = '';
}

function kcPaintTimes() {
  if (!KC.panel) return;
  for (const t of KC.panel.querySelectorAll('.kc-time')) { const j = KC.jobs.get(t.dataset.id); if (j) t.textContent = kcDur(j); }
  const j = KC.jobs.get(KC.sel);
  const meta = KC.panel.querySelector('.kc-meta');
  if (!j) { meta.textContent = ''; return; }
  const bits = [T(KC_STATE[j.status] || j.status), KC_KIND[j.kind] || j.kind, j.source === 'user' ? T('dein Befehl') : T('von der KI'), kcDur(j)];
  if (j.status === 'running' && j.deadline) bits.push(T('Zeitlimit in') + ' ' + Math.max(0, Math.round((j.deadline - Date.now()) / 1000)) + ' s');
  if (j.status === 'running' && j.kind !== 'sandbox') bits.push(T(j.stdinOpen ? 'Eingabe offen' : 'Eingabe geschlossen'));
  if (j.cwd) bits.push(j.cwd);
  meta.textContent = bits.join(' · ');
  meta.className = 'kc-meta ' + j.status;
}
