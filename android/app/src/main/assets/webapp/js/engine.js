'use strict';
/* ══════════════════════════════════════════════════════════════════════════
   engine.js (Oberfläche)  –  „Modelle & Engine“ (V92)
   Knopf „Modelle“ in der oberen Leiste. Modelle von Hugging Face suchen und laden, lokal starten,
   die eingebaute Engine (llama.cpp, dieselbe Grundlage wie Ollama und LM Studio) laden und aktualisieren.
   Läuft ein Modell, wird automatisch die Verbindung „Eingebaute Engine (llama.cpp)“ angelegt und aktiv gesetzt.
   Der Hauptprozess-Teil liegt in ../../engine.js. Unter Android und im Hub gibt es api.engine nicht:
   dann bleibt der Knopf verborgen und nichts hier läuft.
   ══════════════════════════════════════════════════════════════════════════ */

const ENG_CONN_ID = 'llmbox_engine';
const ENG = { st: null, jobs: new Map(), server: null, models: null, modal: null, nav: null, pane: null, tab: 'models', ui: {}, log: '', hf: { q: '', sort: 'downloads', items: null, repo: null, detail: null, busy: false } };
const engAvail = () => typeof api !== 'undefined' && api && api.engine && !window.IS_ANDROID;

const ENG_TABS = [
  { id: 'models', ic: 'box', label: 'Meine Modelle' },
  { id: 'hf', ic: 'search', label: 'Hugging Face' },
  { id: 'engine', ic: 'cpu', label: 'Engine' },
  { id: 'log', ic: 'file', label: 'Protokoll' },
  { id: 'set', ic: 'sliders', label: 'Einstellungen' },
];

const engGB = (b) => (b > 0 ? (b >= 1e9 ? dec((b / 1e9).toFixed(b >= 1e10 ? 1 : 2)) + ' GB' : dec((b / 1e6).toFixed(0)) + ' MB') : '–');
const engNum = (n) => (n >= 1e6 ? dec((n / 1e6).toFixed(1)) + ' M' : n >= 1e3 ? dec((n / 1e3).toFixed(1)) + ' k' : String(n || 0));
const ENG_AUX = {
  draft: 'Zusatzmodul (spekulatives Dekodieren), kein eigenes Modell',
  adapter: 'LoRA-Adapter, kein eigenes Modell',
  mmproj: 'Bild-Projektor, kein eigenes Modell',
};
const engSrcLabel ={ llmbox: 'LLM Box', ollama: 'Ollama', lmstudio: 'LM Studio', datei: 'Datei' };

/* Passt das Modell in den Speicher? Grobe Schätzung: Dateigröße + etwa 15 % für Kontext und Puffer. */
function engFit(size) {
  const st = ENG.st || {};
  const vram = (st.gpus || []).reduce((s, g) => s + (g.vramMB || 0), 0) * 1048576;
  const ram = st.ramBytes || 0;
  const need = size * 1.15;
  if (st.platform === 'darwin' && ram) return need < ram * 0.7 ? ['ok', T('passt')] : ['bad', T('zu groß')];
  if (vram && need < vram) return ['ok', T('passt in die GPU')];
  if (ram && need < vram + ram * 0.6) return ['mid', vram ? T('GPU + Arbeitsspeicher (langsamer)') : T('nur CPU')];
  if (!ram) return ['', ''];
  return ['bad', T('vermutlich zu groß')];
}

/* ───── Verbindung zur laufenden Engine ───── */
function engApplyConn(res) {
  if (!res || !res.baseUrl) return;
  const conns = S.settings.connections;
  let c = conns.find((x) => x.id === ENG_CONN_ID);
  if (!c) {
    c = { id: ENG_CONN_ID, name: 'Eingebaute Engine (llama.cpp)', type: 'openai', baseUrl: res.baseUrl, apiKey: '', extraParams: true, thinkMode: 'template' };
    conns.push(c);
  }
  c.baseUrl = res.baseUrl;
  c.apiKey = res.apiKey || '';
  S.settings.activeConnection = c.id;
  if (S.chat) S.chat.connectionId = c.id;   // wie bei der Auswahl oben in der Leiste (app.js, #sel-conn)
  if (res.alias) {
    S.settings.model = res.alias;
    if (S.chat) S.chat.model = res.alias;
  }
  changed();
  try { renderConnSelect(); } catch {}
  try { refreshModels(); } catch {}
}

async function engStart(model, mmproj, alias) {
  if (ENG.ui.startBusy) return;
  ENG.ui.startBusy = true;
  toast(T('Modell wird gestartet … (große Modelle brauchen etwas Zeit)'), 4000);
  engRender();
  let r;
  try { r = await api.engine.start({ model, mmproj: mmproj || '', alias }); } catch (e) { r = { ok: false, error: e.message }; }
  ENG.ui.startBusy = false;
  if (r.ok) {
    ENG.lastKey = r.apiKey || '';
    engApplyConn(r);
    toast(`${T('Modell läuft')}: ${r.alias} · ${r.baseUrl}`, 6000);
  } else {
    toast(T(r.error || 'Start fehlgeschlagen'), 12000);
    if (ENG.modal) engSwitch('log');
  }
  engRefresh();
}

async function engStop() {
  await api.engine.stop();
  engRefresh();
}

/* ───── Daten holen ───── */
async function engRefresh({ gpus = false, version = false } = {}) {
  if (!engAvail()) return;
  try {
    const st = await api.engine.status({ withGpus: gpus, withVersion: version });
    if (version && st.engine) ENG.version = st.engine.version || '';
    ENG.st = st;
    ENG.server = st.server;
    ENG.jobs = new Map(st.jobs.map((j) => [j.id, j]));   // Hauptprozess ist maßgeblich (ausgeblendete bleiben weg)
  } catch {}
  engRender();
  engBtnState();
}
async function engLoadModels() {
  try { ENG.models = await api.engine.models(); } catch (e) { ENG.models = { ok: false, error: e.message, items: [] }; }
  if (ENG.tab === 'models') engRender();
}

function engOnEvent(m) {
  if (m.type === 'job') {
    ENG.jobs.set(m.job.id, m.job);
    engRenderJobs();
    if (m.job.state === 'done' && m.job.kind === 'model') toast(`${T('Download fertig')}: ${m.job.label}`, 5000);
    if (m.job.state === 'error') toast(`${T('Fehler')}: ${T(m.job.error)}`, 10000);
  } else if (m.type === 'server') {
    ENG.server = m.server;
    if (ENG.st) ENG.st.server = { ...ENG.st.server, ...m.server };
    engBtnState();
    if (ENG.tab === 'models' || ENG.tab === 'engine') engRender();
    if (m.server.state === 'error' && m.server.error) toast(`${T('Engine')}: ${T(m.server.error)}`, 12000);
  } else if (m.type === 'models') {
    engLoadModels();
  } else if (m.type === 'status') {
    engRefresh({ version: true });
  } else if (m.type === 'log') {
    ENG.log = m.tail;
    const pre = ENG.ui.log;
    if (pre && pre.isConnected) {
      const atEnd = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 30;
      pre.textContent = ENG.log;
      if (atEnd) pre.scrollTop = pre.scrollHeight;
    }
  }
}

/* ───── Knopf in der oberen Leiste ───── */
function engBtnState() {
  const b = document.getElementById('btn-engine');
  if (!b) return;
  const s = ENG.server && ENG.server.state;
  b.classList.toggle('eng-on', s === 'ready');
  b.classList.toggle('eng-busy', s === 'starting' || [...ENG.jobs.values()].some((j) => j.state === 'running'));
  b.title = s === 'ready' ? `${T('Eingebaute Engine läuft')}: ${ENG.server.model}` : T('Modelle & Engine: Modelle von Hugging Face laden und lokal starten');
}

function engineInit() {
  const b = document.getElementById('btn-engine');
  if (!engAvail()) { if (b) b.remove(); return; }
  if (b) {
    b.innerHTML = icon('download', 16) + '<span>' + T('Modelle') + '</span>';
    b.addEventListener('click', () => openEngine());
  }
  api.engine.onEvent(engOnEvent);
  engRefresh().then(async () => {
    const st = ENG.st;
    if (!st) return;
    const cfg = st.cfg || {};
    // Automatisch starten: zuletzt genutztes Modell
    if (cfg.autoStart && cfg.last && cfg.last.model && st.runnable && (!st.server || st.server.state !== 'ready')) engStart(cfg.last.model, cfg.last.mmproj, cfg.last.alias);
  });
}

/* ───── Fenster ───── */
function openEngine(tab) {
  if (!engAvail()) return;
  if (ENG.modal) { if (tab) engSwitch(tab); return; }
  ENG.nav = el('nav');
  ENG.pane = el('div', { class: 'pane' });
  ENG.modal = openModal({
    title: T('Modelle & Engine'), wide: true, bare: true,
    body: el('div', { class: 'settings eng' }, ENG.nav, ENG.pane),
    onClose: () => { ENG.modal = null; ENG.nav = ENG.pane = null; ENG.ui = {}; },
  });
  const first = tab || (ENG.st && !ENG.st.runnable ? 'engine' : 'models');
  engSwitch(first);
  engRefresh({ gpus: true, version: true });
  engLoadModels();
}

function engSwitch(id) {
  ENG.tab = id;
  engRender();
}

function engRender() {
  if (!ENG.modal || !ENG.pane) return;
  ENG.nav.innerHTML = '';
  ENG_TABS.forEach((t) => ENG.nav.append(el('button', { class: t.id === ENG.tab ? 'active' : '', html: icon(t.ic, 16) + '<span>' + T(t.label) + '</span>', onclick: () => engSwitch(t.id) })));
  const keepScroll = ENG.pane.scrollTop;
  ENG.pane.innerHTML = '';
  ENG.ui.jobs = el('div', { class: 'eng-jobs' });
  ENG.pane.append(ENG.ui.jobs);
  engRenderJobs();
  const id = ENG.tab;
  if (id === 'models') ENG.pane.append(engBuildModels());
  else if (id === 'hf') ENG.pane.append(engBuildHf());
  else if (id === 'engine') ENG.pane.append(engBuildEngine());
  else if (id === 'log') ENG.pane.append(engBuildLog());
  else ENG.pane.append(engBuildSettings());
  ENG.pane.scrollTop = keepScroll;
}

/* ───── Downloads (oben in jeder Seite) ───── */
function engRenderJobs() {
  engBtnState();
  const box = ENG.ui.jobs;
  if (!box || !box.isConnected) return;
  box.innerHTML = '';
  const jobs = [...ENG.jobs.values()].sort((a, b) => b.startedAt - a.startedAt).slice(0, 6);
  if (!jobs.length) return;
  for (const j of jobs) {
    const pct = j.total ? Math.min(100, (j.done / j.total) * 100) : 0;
    const eta = j.speed > 0 && j.total ? (j.total - j.done) / j.speed : null;
    const parts = [];
    if (j.state === 'running') {
      if (j.total) parts.push(`${engGB(j.done)} / ${engGB(j.total)} (${Math.floor(pct)} %)`);
      if (j.speed) parts.push(`${engGB(j.speed)}/s`);
      if (eta !== null) parts.push(`${T('noch')} ${fmt.dur(eta)}`);
      if (j.step) parts.push(T(j.step));
    } else if (j.state === 'done') parts.push(T(j.step || 'Fertig'));
    else if (j.state === 'canceled') parts.push(T('Abgebrochen (erneut laden setzt fort)'));
    else parts.push(T(j.error || 'Fehler'));
    const btns = [];
    if (j.state === 'running') btns.push(el('button', { class: 'btn', text: T('Abbrechen'), onclick: () => api.engine.cancel(j.id) }));
    if (j.state === 'done' && j.kind === 'model' && j.main) btns.push(el('button', { class: 'btn primary', text: T('Starten'), onclick: () => engStart(j.main, '', '') }));
    if (j.state === 'done' && j.kind === 'model' && j.main) btns.push(el('button', { class: 'icon-btn', html: icon('trash', 15), title: T('Modell löschen'), onclick: async () => {
      if (!(await confirmModal(T('Modell löschen'), `${j.label}\n\n${T('Die Datei wird endgültig gelöscht.')}`, { okLabel: T('Löschen'), danger: true }))) return;
      const r = await api.engine.deleteModel(j.main);
      if (!r.ok) { toast(T(r.error || 'Fehler'), 8000); return; }
      await api.engine.dismissJob(j.id);
      ENG.jobs.delete(j.id); engRenderJobs(); engLoadModels();
      toast(T('Modell gelöscht'));
    } }));
    if (j.state !== 'running') btns.push(el('button', { class: 'icon-btn', html: icon('x', 14), title: T('Aus der Liste nehmen (die Datei bleibt erhalten)'), onclick: () => { ENG.jobs.delete(j.id); engRenderJobs(); api.engine.dismissJob(j.id); } }));
    box.append(el('div', { class: 'eng-job ' + j.state },
      el('div', { class: 'eng-job-head' }, el('b', { text: j.label }), el('span', { class: 'eng-job-btns' }, btns)),
      j.state === 'running' ? el('div', { class: 'progress' }, el('i', { style: { width: pct.toFixed(1) + '%' } })) : null,
      el('div', { class: 'fhint', text: (j.file && j.state === 'running' ? j.file + ' · ' : '') + parts.join(' · ') })));
  }
}

/* ───── Seite „Meine Modelle“ ───── */
function engServerCard() {
  const s = (ENG.st && ENG.st.server) || ENG.server || { state: 'stopped' };
  const label = { ready: T('Läuft'), starting: T('Startet …'), stopping: T('Wird beendet …'), error: T('Fehler'), stopped: T('Aus') }[s.state] || s.state;
  const card = el('div', { class: 'eng-card eng-srv ' + s.state });
  const en = s.state !== 'stopped' && s.engineName ? s.engineName : (ENG.st && ENG.st.activeName) || '';
  card.append(el('div', { class: 'eng-srv-head' }, el('span', { class: 'eng-dot' }), el('b', { text: T('Eingebaute Engine') + ': ' + label }),
    en ? el('span', { class: 'eng-tag', text: en, title: T('Verwendete Engine') }) : null,
    s.model && s.state !== 'stopped' ? el('span', { class: 'eng-tag', text: s.model }) : null));
  if (s.state === 'ready' || s.state === 'starting') {
    card.append(el('div', { class: 'fhint', text: `${T('Adresse')}: ${s.baseUrl || ''}${s.host === '0.0.0.0' ? ' · ' + T('im Netzwerk erreichbar') : ''}` }));
    const row = el('div', { class: 'eng-row' });
    if (s.state === 'ready') row.append(el('button', { class: 'btn', text: T('Im Chat verwenden'), onclick: () => { engApplyConn({ baseUrl: s.baseUrl, alias: s.model, apiKey: ENG.lastKey || '' }); toast(T('Verbindung „Eingebaute Engine“ ist aktiv.')); } }));
    row.append(el('button', { class: 'btn danger', text: T('Beenden'), onclick: engStop }));
    row.append(el('button', { class: 'btn', text: T('Protokoll'), onclick: () => engSwitch('log') }));
    card.append(row);
  } else if (s.state === 'error') {
    card.append(el('div', { class: 'fhint eng-err', text: T(s.error || '') }));
    card.append(el('div', { class: 'eng-row' }, el('button', { class: 'btn', text: T('Protokoll ansehen'), onclick: () => engSwitch('log') })));
  } else if (ENG.st && !ENG.st.runnable) {
    card.append(el('div', { class: 'fhint', text: T('Die Engine ist noch nicht installiert. Sie wird einmalig geladen (je nach Grafikkarte etwa 30 MB bis 600 MB).') }));
    card.append(el('div', { class: 'eng-row' }, el('button', { class: 'btn primary', text: T('Engine einrichten'), onclick: () => engSwitch('engine') })));
  } else {
    card.append(el('div', { class: 'fhint', text: T('Wähle unten ein Modell und klicke „Starten“. Noch keine Modelle? Unter „Hugging Face“ suchen und laden.') }));
  }
  return card;
}

function engQuickRun() {
  const r = (ENG.st && ENG.st.cfg && ENG.st.cfg.run) || {};
  const ctx = el('input', { type: 'number', min: '0', step: '1024', value: r.ctx ?? 8192, style: { width: '110px' } });
  const ngl = el('input', { type: 'number', min: '-1', max: '999', value: r.ngl ?? -1, style: { width: '80px' } });
  const save = () => api.engine.setCfg({ run: { ctx: +ctx.value, ngl: +ngl.value } }).then((x) => { if (x.cfg && ENG.st) ENG.st.cfg = x.cfg; });
  ctx.addEventListener('change', save); ngl.addEventListener('change', save);
  return el('div', { class: 'eng-row eng-quick' },
    el('label', { title: T('Kontextlänge in Token. 0 = Wert aus dem Modell (kann sehr viel Speicher brauchen).') }, el('span', { text: T('Kontext') }), ctx),
    el('label', { title: T('Wie viele Schichten auf der Grafikkarte rechnen. -1 = alle (schnellste), 0 = nur CPU. Bei „zu wenig Speicher“ verkleinern.') }, el('span', { text: T('GPU-Schichten') }), ngl),
    el('span', { class: 'fhint', text: T('Gilt beim nächsten Start. Mehr unter „Einstellungen“.') }));
}

function engBuildModels() {
  const wrap = el('div');
  wrap.append(el('h3', { text: T('Meine Modelle') }), engServerCard(), engQuickRun());
  const tools = el('div', { class: 'eng-row' },
    el('button', { class: 'btn primary', html: icon('search', 15) + ' ' + T('Modelle auf Hugging Face suchen'), onclick: () => engSwitch('hf') }),
    el('button', { class: 'btn', text: T('GGUF-Datei hinzufügen …'), onclick: async () => { const r = await api.engine.addFile(); if (r.ok) engLoadModels(); else if (!r.canceled) toast(T(r.error || 'Fehler')); } }),
    el('button', { class: 'btn', text: T('Modellordner öffnen'), onclick: () => api.engine.openDir('models') }),
    el('button', { class: 'icon-btn', html: icon('refresh', 16), title: T('Neu einlesen'), onclick: engLoadModels }));
  wrap.append(tools);
  const m = ENG.models;
  if (!m) { wrap.append(el('div', { class: 'fhint', text: T('Lese Modelle …') })); return wrap; }
  if (!m.ok) { wrap.append(el('div', { class: 'fhint eng-err', text: T(m.error || 'Fehler') })); return wrap; }
  if (!m.items.length) {
    wrap.append(el('div', { class: 'eng-empty' },
      el('div', { text: T('Noch keine Modelle vorhanden.') }),
      el('div', { class: 'fhint', text: T('Unter „Hugging Face“ findest du tausende Modelle im GGUF-Format (z. B. Qwen, Llama, Gemma, Mistral, Phi). Modelle, die du schon mit Ollama oder LM Studio geladen hast, erscheinen hier automatisch.') })));
    return wrap;
  }
  const srv = (ENG.st && ENG.st.server) || {};
  const groups = {};
  for (const it of m.items) (groups[it.source] = groups[it.source] || []).push(it);
  for (const src of ['llmbox', 'datei', 'ollama', 'lmstudio']) {
    const items = groups[src];
    if (!items || !items.length) continue;
    wrap.append(el('div', { class: 'eng-sub', text: T(src === 'llmbox' ? 'Im Modellordner der LLM Box' : src === 'ollama' ? 'Aus Ollama (wird nur gelesen, nicht kopiert)' : src === 'lmstudio' ? 'Aus LM Studio (wird nur gelesen, nicht kopiert)' : 'Einzelne Dateien') }));
    const list = el('div', { class: 'eng-list' });
    for (const it of items.sort((a, b) => a.name.localeCompare(b.name))) {
      const running = srv.state !== 'stopped' && srv.state !== 'error' && ENG.st && ENG.st.server && ENG.st.cfg && ENG.st.cfg.last && ENG.st.cfg.last.model === it.file;
      const useProj = el('input', { type: 'checkbox' });
      useProj.checked = true;
      const fit = engFit(it.size);
      const row = el('div', { class: 'eng-item' + (running ? ' running' : '') },
        el('div', { class: 'eng-item-main' },
          el('div', { class: 'eng-item-name', text: it.name, title: it.file }),
          el('div', { class: 'eng-item-meta' },
            it.quant ? el('span', { class: 'eng-tag', text: it.quant }) : null,
            it.arch ? el('span', { class: 'eng-tag', text: it.arch, title: T('Architektur') }) : null,
            it.aux ? el('span', { class: 'eng-fit bad', text: T(ENG_AUX[it.aux] || 'Zusatzdatei, kein eigenständiges Modell') }) : null,
            it.old ? el('span', { class: 'eng-fit mid', text: T('veraltete Fassung') }) : null,
            el('span', { text: engGB(it.size) }),
            it.parts > 1 ? el('span', { text: `${it.parts} ${T('Teile')}` }) : null,
            !it.complete ? el('span', { class: 'eng-err', text: T('unvollständig') }) : null,
            fit[1] ? el('span', { class: 'eng-fit ' + fit[0], text: fit[1] }) : null,
            it.mmproj.length ? el('label', { class: 'eng-proj', title: T('Bild-Projektor (mmproj) mitladen: Das Modell kann dann Bilder verstehen.') }, useProj, el('span', { text: T('Bilder') })) : null)),
        el('div', { class: 'eng-item-btns' },
          running ? el('button', { class: 'btn danger', text: T('Beenden'), onclick: engStop })
            : el('button', { class: 'btn primary', text: ENG.ui.startBusy ? T('Startet …') : T('Starten'), disabled: ENG.ui.startBusy || !it.complete || !!it.aux || !(ENG.st && ENG.st.runnable), title: it.aux ? T('Diese Datei läuft nur zusammen mit dem Hauptmodell und lässt sich nicht allein starten.') : null, onclick: () => engStart(it.file, it.mmproj.length && useProj.checked ? it.mmproj[0] : '', src === 'ollama' ? it.name.replace(/[^\w.:-]/g, '_') : '') }),
          it.deletable || src === 'datei' ? el('button', { class: 'icon-btn', html: icon('trash', 15), title: src === 'datei' ? T('Aus der Liste nehmen') : T('Löschen'), onclick: async () => {
            if (src !== 'datei' && !(await confirmModal(T('Modell löschen'), `${it.name}\n${engGB(it.size)}\n\n${T('Die Datei wird endgültig gelöscht.')}`, { okLabel: T('Löschen'), danger: true }))) return;
            const r = await api.engine.deleteModel(it.file);
            if (!r.ok) toast(T(r.error || 'Fehler'), 8000);
            engLoadModels();
          } }) : null));
      list.append(row);
    }
    wrap.append(list);
  }
  wrap.append(el('div', { class: 'fhint', style: { marginTop: '10px' }, text: `${T('Modellordner')}: ${m.modelsDir}` }));
  return wrap;
}

/* ───── Seite „Hugging Face“ ───── */
const ENG_REPO_RE = /^(?:https?:\/\/huggingface\.co\/)?([A-Za-z0-9][\w.-]*\/[A-Za-z0-9][\w.-]*)\/?(?:(?:tree|blob|resolve)\/.*)?$/;

async function engHfSearch() {
  const h = ENG.hf;
  h.busy = true; h.err = ''; engRender();
  try {
    const r = await api.engine.hfSearch({ q: h.q, sort: h.sort });
    if (r.ok) h.items = r.items; else h.err = r.error;
  } catch (e) { h.err = e.message; }
  h.busy = false;
  engRender();
}
async function engHfOpen(repo) {
  const h = ENG.hf;
  h.repo = repo; h.detail = null; h.busy = true; h.err = '';
  engRender();
  try {
    const r = await api.engine.hfFiles(repo);
    if (r.ok) h.detail = r; else h.err = r.error;
  } catch (e) { h.err = e.message; }
  h.busy = false;
  engRender();
}

function engBuildHf() {
  const h = ENG.hf;
  const wrap = el('div');
  wrap.append(el('h3', { text: T('Modelle von Hugging Face') }));
  if (h.repo) return engBuildHfDetail(wrap);
  wrap.append(el('div', { class: 'fhint', text: T('Gesucht wird nach Modellen im GGUF-Format, dem Format von llama.cpp, Ollama und LM Studio. Du kannst auch einen Namen wie „Qwen/Qwen3-8B“ oder einen Link eingeben: Hat das Original kein GGUF, zeigt die LLM Box passende GGUF-Fassungen.') }));
  const q = el('input', { type: 'search', value: h.q, placeholder: T('z. B. qwen3, llama 3.3, gemma, mistral, phi …'), style: { flex: '1' } });
  const sort = el('select', {}, [['downloads', 'Meiste Downloads'], ['trendingScore', 'Im Trend'], ['likes', 'Meiste Likes'], ['lastModified', 'Neueste']].map(([v, l]) => el('option', { value: v, text: T(l), selected: h.sort === v })));
  const go = () => {
    h.q = q.value.trim(); h.sort = sort.value;
    const m = ENG_REPO_RE.exec(h.q);
    if (m && h.q.includes('/')) engHfOpen(m[1]); else engHfSearch();
  };
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  sort.addEventListener('change', go);
  wrap.append(el('div', { class: 'eng-row' }, q, sort, el('button', { class: 'btn primary', text: T('Suchen'), onclick: go })));
  if (h.err) wrap.append(el('div', { class: 'fhint eng-err', text: T(h.err) }));
  if (h.busy) { wrap.append(el('div', { class: 'fhint', text: T('Suche läuft …') })); return wrap; }
  if (!h.items) { setTimeout(() => { if (!ENG.hf.items && !ENG.hf.busy) { ENG.hf.sort = 'trendingScore'; engHfSearch(); } }, 0); return wrap; }
  if (!h.items.length) { wrap.append(el('div', { class: 'fhint', text: T('Keine GGUF-Modelle gefunden. Anderen Suchbegriff versuchen (meist reicht der Modellname ohne Größe).') })); return wrap; }
  const list = el('div', { class: 'eng-list' });
  for (const m of h.items) {
    list.append(el('div', { class: 'eng-item clickable', onclick: () => engHfOpen(m.id) },
      el('div', { class: 'eng-item-main' },
        el('div', { class: 'eng-item-name', text: m.id }),
        el('div', { class: 'eng-item-meta' },
          el('span', { text: `↓ ${engNum(m.downloads)}` }), el('span', { text: `♥ ${engNum(m.likes)}` }),
          m.updated ? el('span', { text: new Date(m.updated).toLocaleDateString(locale()) }) : null,
          m.gated ? el('span', { class: 'eng-fit mid', text: T('Zugang nötig') }) : null,
          ...m.tags.slice(0, 4).map((t) => el('span', { class: 'eng-tag', text: t })))),
      el('div', { class: 'eng-item-btns' }, el('span', { html: icon('chevron', 16) }))));
  }
  wrap.append(list);
  return wrap;
}

function engBuildHfDetail(wrap) {
  const h = ENG.hf;
  const back = el('button', { class: 'btn', html: '← ' + T('Zurück zur Suche'), onclick: () => { h.repo = null; h.detail = null; h.err = ''; engRender(); } });
  wrap.append(el('div', { class: 'eng-row' }, back, el('button', { class: 'btn', text: T('Auf huggingface.co öffnen'), onclick: () => api.openExternal('https://huggingface.co/' + h.repo) })));
  wrap.append(el('h3', { text: h.repo, style: { wordBreak: 'break-all' } }));
  if (h.busy) { wrap.append(el('div', { class: 'fhint', text: T('Lese Dateiliste …') })); return wrap; }
  if (h.err) {
    wrap.append(el('div', { class: 'fhint eng-err', text: T(h.err) }));
    if (/Token|Zugriff/i.test(h.err)) wrap.append(el('div', { class: 'eng-row' }, el('button', { class: 'btn', text: T('Token eintragen'), onclick: () => engSwitch('set') })));
    return wrap;
  }
  const d = h.detail;
  if (!d) return wrap;
  const meta = [];
  if (d.arch) meta.push(`${T('Architektur')}: ${d.arch}`);
  if (d.params) meta.push(`${T('Parameter')}: ${d.params >= 1e9 ? dec((d.params / 1e9).toFixed(1)) + ' ' + T('Mrd.') : dec((d.params / 1e6).toFixed(0)) + ' ' + T('Mio.')}`);
  if (d.ctx) meta.push(`${T('Kontext')}: ${fmt.num(d.ctx)}`);
  if (d.license) meta.push(`${T('Lizenz')}: ${d.license}`);
  meta.push(`↓ ${engNum(d.downloads)} · ♥ ${engNum(d.likes)}`);
  wrap.append(el('div', { class: 'fhint', text: meta.join(' · ') }));
  if (d.baseModel && d.baseModel.length) wrap.append(el('div', { class: 'fhint', text: `${T('Grundmodell')}: ${d.baseModel.join(', ')}` }));
  if (d.license) wrap.append(el('div', { class: 'fhint', text: T('Bitte die Lizenz des Modells beachten (Modellkarte auf huggingface.co).') }));
  if (!d.variants.length) {
    wrap.append(el('div', { class: 'eng-card' },
      el('b', { text: T('Dieses Repository enthält keine GGUF-Dateien.') }),
      el('div', { class: 'fhint', text: d.safetensors ? T('Es liegt im Originalformat (safetensors) vor. Die Engine braucht GGUF. Für fast jedes bekannte Modell gibt es GGUF-Fassungen anderer Anbieter (z. B. unsloth, bartowski, lmstudio-community, Qwen, ggml-org):') : T('Passende GGUF-Fassungen:') })));
    const list = el('div', { class: 'eng-list' });
    for (const m of d.alternatives || []) list.append(el('div', { class: 'eng-item clickable', onclick: () => engHfOpen(m.id) },
      el('div', { class: 'eng-item-main' }, el('div', { class: 'eng-item-name', text: m.id }), el('div', { class: 'eng-item-meta' }, el('span', { text: `↓ ${engNum(m.downloads)}` }), el('span', { text: `♥ ${engNum(m.likes)}` }))),
      el('div', { class: 'eng-item-btns' }, el('span', { html: icon('chevron', 16) }))));
    if (!(d.alternatives || []).length) list.append(el('div', { class: 'fhint', text: T('Keine gefunden. Suche nach dem Modellnamen mit „GGUF“.') }));
    wrap.append(list);
    return wrap;
  }
  // Bild-Projektor
  let proj = null;
  if (d.mmproj.length) {
    proj = el('select', {}, el('option', { value: '', text: T('ohne Bildverständnis') }), ...d.mmproj.map((p, i) => el('option', { value: String(i), text: `${p.path.split('/').pop()} (${engGB(p.size)})`, selected: i === 0 })));
    wrap.append(el('div', { class: 'eng-row' }, el('span', { text: T('Bilder verstehen (mmproj)') + ':' }), proj));
  }
  if (d.mainline) wrap.append(el('div', { class: 'eng-card fhint', text: T('Dieses Repository enthält eigene Dateien für das offizielle llama.cpp (Ordner „Mainline_Support“). Nur diese werden angeboten, denn die Hauptdateien brauchen hier eine Sonderversion (z. B. Unsloth Studio). Sie werden beim Laden als .gguf gespeichert.') }));
  if (d.hidden) wrap.append(el('div', { class: 'fhint', text: `${d.hidden} ${T('Zusatzdateien (z. B. für spekulatives Dekodieren) und veraltete Fassungen sind ausgeblendet, weil sie sich nicht allein starten lassen.')}` }));
  wrap.append(el('div', { class: 'fhint', text: T('Wähle eine Quantisierung. Faustregel: Q4_K_M ist ein guter Kompromiss aus Größe und Qualität, Q5/Q6/Q8 sind genauer und größer, Q2/Q3/IQ kleiner und ungenauer.') }));
  const list = el('div', { class: 'eng-list' });
  for (const v of d.variants) {
    const fit = engFit(v.size);
    const rec = /Q4_K_M/i.test(v.quant);
    const projFiles = () => (proj && proj.value !== '' ? [d.mmproj[+proj.value]] : []);
    const mainPath = v.parts[0].path.replace(/\.gguf_file$/i, '.gguf');   // so liegt sie lokal
    list.append(el('div', { class: 'eng-item' + (rec ? ' rec' : '') },
      el('div', { class: 'eng-item-main' },
        el('div', { class: 'eng-item-name', text: v.name }),
        el('div', { class: 'eng-item-meta' },
          v.quant ? el('span', { class: 'eng-tag', text: v.quant }) : null,
          el('span', { text: engGB(v.size) }),
          v.split ? el('span', { text: `${v.parts.length} ${T('Teile')}` }) : null,
          fit[1] ? el('span', { class: 'eng-fit ' + fit[0], text: fit[1] }) : null,
          rec ? el('span', { class: 'eng-fit ok', text: T('empfohlen') }) : null,
          v.local ? el('span', { class: 'eng-fit ok', text: '✓ ' + T('vorhanden') }) : null)),
      el('div', { class: 'eng-item-btns' },
        v.local
          ? el('button', { class: 'btn primary', text: T('Starten'), onclick: async () => {
            const models = await api.engine.models();
            const it = (models.items || []).find((x) => x.file.replace(/\\/g, '/').endsWith(d.repo + '/' + mainPath));
            if (it) engStart(it.file, it.mmproj[0] || '', ''); else toast(T('Datei nicht gefunden. Unter „Meine Modelle“ neu einlesen.'));
          } })
          : el('button', { class: 'btn primary', html: icon('download', 15) + ' ' + T('Laden'), onclick: () => engDownload(d.repo, [...v.parts, ...projFiles()], `${d.repo} · ${v.quant || v.name}`) }))));
  }
  wrap.append(list);
  return wrap;
}

async function engDownload(repo, files, label) {
  const total = files.reduce((s, f) => s + (f.size || 0), 0);
  const free = ENG.st && ENG.st.free;
  if (total > 4e9 && !(await confirmModal(T('Modell laden'), `${label}\n${engGB(total)}${free > 0 ? `\n${T('Frei')}: ${engGB(free)}` : ''}\n\n${T('Der Download läuft im Hintergrund weiter, auch wenn du dieses Fenster schließt. Ein Abbruch kann später fortgesetzt werden.')}`, { okLabel: T('Laden') }))) return;
  const r = await api.engine.hfDownload({ repo, files: files.map((f) => ({ path: f.path, size: f.size, sha256: f.sha256 })), label });
  if (!r.ok) toast(T(r.error || 'Fehler'), 10000);
  else { ENG.jobs.set(r.job.id, r.job); engRenderJobs(); }
}

/* ───── Seite „Engine“ ───── */
/* Liste der Engines: offizielles llama.cpp und eigene (anderer llama-server-Build, Strata, beliebiger Startbefehl) */
function engBuildEngineList() {
  const st = ENG.st || {};
  const wrap = el('div');
  wrap.append(el('h3', { text: T('Engines') }));
  wrap.append(el('div', { class: 'fhint', text: T('Gestartet wird mit der hier gewählten Engine. Neben dem offiziellen llama.cpp kannst du eigene Engines eintragen: einen anderen llama-server (selbst gebaut oder eine Sonderversion), Strata oder ein beliebiges Programm mit OpenAI-kompatibler Schnittstelle.') }));
  const sel = st.engineSel || '';
  const list = el('div', { class: 'eng-list' });
  const choose = async (id) => { const r = await api.engine.selectEngine(id); if (!r.ok) toast(T(r.error || 'Fehler')); engRefresh({ version: true }); };
  const kindLabel = (k) => (k === 'llama' ? T('llama.cpp-kompatibel') : T('Eigener Startbefehl'));
  const e0 = st.engine;
  list.append(el('div', { class: 'eng-item' + (!sel ? ' running' : '') },
    el('div', { class: 'eng-item-main' },
      el('div', { class: 'eng-item-name', text: T('llama.cpp (offiziell)') }),
      el('div', { class: 'eng-item-meta' }, el('span', { class: 'eng-tag', text: kindLabel('llama') }),
        el('span', { text: e0 ? `${e0.tag} · ${String(e0.backend).toUpperCase()}` : T('noch nicht geladen') }))),
    el('div', { class: 'eng-item-btns' }, !sel ? el('span', { class: 'eng-fit ok', text: T('Aktiv') }) : el('button', { class: 'btn', text: T('Verwenden'), disabled: !e0, onclick: () => choose('') }))));
  for (const e of st.engines || []) {
    const active = sel === e.id;
    const row = el('div', { class: 'eng-item' + (active ? ' running' : '') });
    const editBox = el('div', { class: 'eng-edit', style: { display: ENG.ui.editEng === e.id ? '' : 'none' } });
    row.append(el('div', { class: 'eng-item-main' },
      el('div', { class: 'eng-item-name', text: e.name, title: e.bin }),
      el('div', { class: 'eng-item-meta' }, el('span', { class: 'eng-tag', text: kindLabel(e.kind) }), e.version ? el('span', { text: e.version }) : null),
      el('div', { class: 'fhint', text: e.bin }),
      e.warning ? el('div', { class: 'fhint eng-err', text: T(e.warning) }) : null),
    el('div', { class: 'eng-item-btns' },
      active ? el('span', { class: 'eng-fit ok', text: T('Aktiv') }) : el('button', { class: 'btn', text: T('Verwenden'), onclick: () => choose(e.id) }),
      el('button', { class: 'btn', text: T('Testen'), onclick: async (ev) => { ev.target.disabled = true; ev.target.textContent = T('Prüfe …'); const r = await api.engine.testEngine(e.id); toast(r.ok ? `${T('Engine antwortet')}: ${r.text}` : T(r.text || 'Fehler'), 10000); engRefresh(); } }),
      el('button', { class: 'icon-btn', html: icon('edit', 15), title: T('Bearbeiten'), onclick: () => { ENG.ui.editEng = ENG.ui.editEng === e.id ? '' : e.id; engRender(); } }),
      el('button', { class: 'icon-btn', html: icon('trash', 15), title: T('Aus der Liste entfernen (Dateien bleiben erhalten)'), onclick: async () => {
        if (!(await confirmModal(T('Engine entfernen'), `${e.name}\n\n${T('Nur der Eintrag wird entfernt. Die Dateien der Engine bleiben erhalten.')}`, { okLabel: T('Entfernen'), danger: true }))) return;
        const r = await api.engine.delEngine(e.id); if (!r.ok) toast(T(r.error || 'Fehler')); engRefresh();
      } })));
    if (ENG.ui.editEng === e.id) {
      const inp = (v, ph) => el('input', { type: 'text', value: v || '', placeholder: ph || '', style: { width: '100%' } });
      const f = { name: inp(e.name), bin: inp(e.bin) };
      editBox.append(frow(T('Name'), '', f.name), frow(T('Programm'), T('Pfad zur ausführbaren Datei (.exe, .cmd oder ohne Endung).'), f.bin));
      if (e.kind === 'cmd') {
        f.args = inp(e.args, 'serve --model {model} --port {port}');
        f.stopArgs = inp(e.stopArgs, T('leer = Prozess beenden'));
        f.health = inp(e.health || '/v1/models');
        f.cwd = inp(e.cwd, T('leer = Ordner des Programms'));
        editBox.append(
          frow(T('Startargumente'), T('Platzhalter: {model} {mmproj} {port} {host} {access} {ctx} {ngl} {parallel} {alias} {apikey}. Ist ein Platzhalter leer, entfällt er samt der Option davor.'), f.args),
          frow(T('Stopp-Argumente'), T('Für Programme, die den Server im Hintergrund weiterlaufen lassen (z. B. „launch --stop“ bei Strata).'), f.stopArgs),
          frow(T('Prüfadresse'), T('Antwortet diese Adresse mit 200, gilt der Server als bereit.'), f.health),
          frow(T('Arbeitsordner'), '', f.cwd));
      }
      editBox.append(el('div', { class: 'eng-row' },
        el('button', { class: 'btn primary', text: T('Speichern'), onclick: async () => {
          const o = { id: e.id }; for (const k of Object.keys(f)) o[k] = f[k].value;
          const r = await api.engine.saveEngine(o);
          if (!r.ok) { toast(T(r.error || 'Fehler')); return; }
          ENG.ui.editEng = ''; toast(T('Gespeichert')); engRefresh();
        } }),
        el('button', { class: 'btn', text: T('Abbrechen'), onclick: () => { ENG.ui.editEng = ''; engRender(); } })));
      row.append(editBox);
    }
    list.append(row);
  }
  wrap.append(list);
  const add = async (type) => {
    toast(T('Engine wird geprüft …'), 3000);
    const r = await api.engine.addEngine(type);
    if (r.canceled) return;
    if (!r.ok) { toast(T(r.error || 'Fehler'), 12000); return; }
    toast(r.warning ? `${T('Eingetragen, aber')}: ${T(r.warning)}` : `${T('Engine eingetragen')}: ${r.engine.name}${r.selected ? ' · ' + T('Aktiv') : ''}`, r.warning ? 15000 : 6000);
    engRefresh({ version: true });
  };
  wrap.append(el('div', { class: 'eng-row' },
    el('button', { class: 'btn', html: icon('folder', 15) + ' ' + T('Engine-Ordner hinzufügen …'), title: T('Ordner mit llama-server (z. B. eigener Build) oder ein Strata-Ordner'), onclick: () => add('dir') }),
    el('button', { class: 'btn', text: T('Programmdatei hinzufügen …'), title: T('llama-server.exe, strata.cmd oder ein anderes Programm'), onclick: () => add('file') })));
  return wrap;
}

function engBuildEngine() {
  const st = ENG.st || {};
  const wrap = el('div');
  wrap.append(engBuildEngineList());
  wrap.append(el('h3', { text: T('Offizielle Engine (llama.cpp)') }));
  wrap.append(el('div', { class: 'fhint', text: T('Die LLM Box nutzt llama.cpp, dieselbe Engine (ggml), auf der Ollama, LM Studio und viele andere lokale Modell-Server aufbauen. Sie läuft als eigener Prozess (llama-server) und bietet eine OpenAI-kompatible Schnittstelle. Die Builds kommen direkt vom offiziellen Projekt github.com/ggml-org/llama.cpp (MIT-Lizenz).') }));
  const e = st.engine;
  const card = el('div', { class: 'eng-card' });
  if (e) {
    card.append(el('div', {}, el('b', { text: `${T('Installiert')}: ${e.tag} · ${e.backend.toUpperCase()}${e.cuda ? ' ' + e.cuda : ''}` }), e.bundled ? el('span', { class: 'eng-tag', style: { marginLeft: '8px' }, text: T('mitgeliefert') }) : null));
    if (ENG.version) card.append(el('div', { class: 'fhint', text: ENG.version }));
    card.append(el('div', { class: 'fhint', text: e.binDir }));
  } else card.append(el('b', { text: T('Noch keine Engine installiert.') }));
  wrap.append(card);

  const gp = st.gpus || [];
  wrap.append(frow(T('Erkannte Hardware'), gp.length ? gp.map((g) => `${g.name}${g.vramMB ? ' · ' + engGB(g.vramMB * 1048576) : ''}${g.driver ? ' · ' + T('Treiber') + ' ' + g.driver : ''}`).join('\n') : T('Keine Grafikkarte erkannt: Die Engine rechnet auf der CPU.'),
    el('span', { text: st.ramBytes ? `${T('Arbeitsspeicher')}: ${engGB(st.ramBytes)}` : '' })));
  const names = { auto: `${T('Automatisch')} (${(st.recommended || 'cpu').toUpperCase()})`, cpu: T('CPU (überall)'), vulkan: T('Vulkan (NVIDIA, AMD, Intel)'), cuda: T('CUDA (NVIDIA, am schnellsten)'), rocm: T('ROCm/HIP (AMD)'), sycl: T('SYCL (Intel Arc)'), metal: T('Metal (Mac)') };
  const be = el('select', {}, ['auto', ...(st.backends || [])].map((b) => el('option', { value: b, text: names[b] || b, selected: ((st.cfg && st.cfg.backend) || 'auto') === b })));
  be.addEventListener('change', async () => { const r = await api.engine.setCfg({ backend: be.value }); if (r.cfg && ENG.st) ENG.st.cfg = r.cfg; });
  wrap.append(frow(T('Variante'), T('Bestimmt, womit gerechnet wird. „Automatisch“ wählt CUDA bei NVIDIA, Vulkan bei AMD/Intel, Metal auf dem Mac, sonst CPU. Startet die Engine nicht, Vulkan oder CPU versuchen.'), be));
  const info = el('div', { class: 'fhint' });
  const running = [...ENG.jobs.values()].some((j) => j.kind === 'engine' && j.state === 'running');
  const btns = el('div', { class: 'eng-row' },
    el('button', { class: 'btn primary', disabled: running, text: e ? T('Engine aktualisieren / neu laden') : T('Engine laden und einrichten'), onclick: async () => {
      const r = await api.engine.install({ backend: be.value });
      if (!r.ok) toast(T(r.error || 'Fehler'), 10000); else { ENG.jobs.set(r.job.id, r.job); engRenderJobs(); }
    } }),
    el('button', { class: 'btn', text: T('Nach Update suchen'), onclick: async () => {
      info.textContent = T('Prüfe …');
      const r = await api.engine.checkUpdate();
      info.textContent = r.ok ? `${T('Neuester Build')}: ${r.latest} (${r.backend}, ${engGB(r.size)}). ${r.update ? T('Update verfügbar.') : T('Du bist auf dem neuesten Stand.')}` : T(r.error || 'Fehler');
    } }),
    el('button', { class: 'btn', text: T('Engine-Ordner öffnen'), onclick: () => api.engine.openDir('engine') }),
    e && !e.bundled ? el('button', { class: 'btn danger', text: T('Entfernen'), onclick: async () => {
      if (!(await confirmModal(T('Engine entfernen'), T('Die geladene Engine wird gelöscht. Deine Modelle bleiben erhalten.'), { okLabel: T('Entfernen'), danger: true }))) return;
      const r = await api.engine.remove(); if (!r.ok) toast(T(r.error)); engRefresh({ version: true });
    } }) : null);
  wrap.append(btns, info);
  return wrap;
}

/* ───── Seite „Protokoll“ ───── */
function engBuildLog() {
  const wrap = el('div');
  wrap.append(el('h3', { text: T('Protokoll der Engine') }));
  const pre = el('pre', { class: 'eng-log', text: ENG.log || T('(noch keine Ausgabe)') });
  ENG.ui.log = pre;
  api.engine.log().then((r) => { if (r && r.ok) { ENG.log = r.log; pre.textContent = r.log || T('(noch keine Ausgabe)'); pre.scrollTop = pre.scrollHeight; } });
  wrap.append(el('div', { class: 'eng-row' },
    el('button', { class: 'btn', text: T('Kopieren'), onclick: () => { navigator.clipboard.writeText(ENG.log || ''); toast(T('Kopiert')); } })), pre);
  return wrap;
}

/* ───── Seite „Einstellungen“ ───── */
function engBuildSettings() {
  const st = ENG.st || {};
  const c = st.cfg || {};
  const r = c.run || {};
  const wrap = el('div');
  const set = async (o) => { const x = await api.engine.setCfg(o); if (x.cfg && ENG.st) ENG.st.cfg = x.cfg; return x; };
  wrap.append(el('h3', { text: T('Einstellungen der Engine') }));

  wrap.append(el('div', { class: 'eng-sub', text: T('Speicherorte') }));
  wrap.append(frow(T('Modellordner'), c.modelsDirEffective || '', el('div', { class: 'eng-row' },
    el('button', { class: 'btn', text: T('Ändern …'), onclick: async () => { const x = await api.engine.pickModelsDir(); if (x.ok) { ENG.st.cfg = x.cfg; engLoadModels(); engRender(); } } }),
    c.modelsDir ? el('button', { class: 'btn', text: T('Standard'), onclick: async () => { await set({ modelsDir: '' }); engLoadModels(); engRender(); } }) : null)));
  const sw = (key, label, hint) => {
    const i = el('input', { type: 'checkbox' }); i.checked = !!c[key];
    i.addEventListener('change', async () => { await set({ [key]: i.checked }); if (key !== 'autoStart') engLoadModels(); });
    return frow(label, hint, el('label', { class: 'switch' }, i, el('span')));
  };
  wrap.append(sw('scanOllama', T('Modelle aus Ollama anzeigen'), T('Bereits mit Ollama geladene Modelle direkt starten (gleiche Engine, die Dateien werden nur gelesen).')));
  wrap.append(sw('scanLmStudio', T('Modelle aus LM Studio anzeigen'), T('GGUF-Dateien aus dem LM-Studio-Ordner (~/.lmstudio/models).')));

  wrap.append(el('div', { class: 'eng-sub', text: 'Hugging Face' }));
  const tok = el('input', { type: 'password', placeholder: c.hasToken ? T('gespeichert (zum Ändern neu eingeben)') : 'hf_…', style: { width: '100%' } });
  wrap.append(frow(T('Zugangstoken (optional)'), T('Nur für zugangsbeschränkte Modelle (z. B. Llama, Gemma): auf huggingface.co die Bedingungen akzeptieren und unter Settings → Access Tokens ein Token „Read“ anlegen. Es wird verschlüsselt gespeichert und nur an huggingface.co gesendet.'),
    el('div', { class: 'eng-row' }, tok,
      el('button', { class: 'btn', text: T('Speichern'), onclick: async () => { if (!tok.value.trim()) return; await set({ hfToken: tok.value }); tok.value = ''; toast(T('Token gespeichert')); engRender(); } }),
      c.hasToken ? el('button', { class: 'btn danger', text: T('Löschen'), onclick: async () => { await set({ hfToken: '' }); engRender(); } }) : null)));

  wrap.append(el('div', { class: 'eng-sub', text: T('Start des Modells') }));
  const num = (k, attrs) => { const i = el('input', { type: 'number', value: r[k] ?? '', ...attrs, style: { width: '120px' } }); i.addEventListener('change', () => set({ run: { [k]: +i.value } })); return i; };
  wrap.append(frow(T('Kontext (Token)'), T('Wie viel Text das Modell auf einmal sieht. Mehr Kontext braucht mehr Speicher. 0 = Wert aus dem Modell.'), num('ctx', { min: 0, step: 1024 })));
  wrap.append(frow(T('GPU-Schichten'), T('-1 = alles auf die Grafikkarte. 0 = nur CPU. Dazwischen: teilweise (wenn der Grafikspeicher nicht reicht).'), num('ngl', { min: -1, max: 999 })));
  wrap.append(frow(T('Parallele Anfragen'), T('Mehrere Chats oder Unteragenten gleichzeitig. Der Kontext wird auf die Plätze aufgeteilt.'), num('parallel', { min: 1, max: 64 })));
  wrap.append(frow(T('Port'), T('Ist er belegt, nimmt die Engine den nächsten freien.'), num('port', { min: 1024, max: 65535 })));
  const fa = el('select', {}, [['auto', 'Automatisch'], ['on', 'An'], ['off', 'Aus']].map(([v, l]) => el('option', { value: v, text: T(l), selected: (r.flashAttn || 'auto') === v })));
  fa.addEventListener('change', () => set({ run: { flashAttn: fa.value } }));
  wrap.append(frow('Flash Attention', T('Spart Speicher und ist meist schneller. Bei Problemen „Aus“.'), fa));
  const extra = el('input', { type: 'text', value: r.extra || '', placeholder: '--cache-type-k q8_0 --cache-type-v q8_0', style: { width: '100%' } });
  extra.addEventListener('change', () => set({ run: { extra: extra.value } }));
  wrap.append(frow(T('Weitere Optionen'), T('Zusätzliche Startoptionen von llama-server (für Fortgeschrittene), z. B. --cache-type-k q8_0 oder --n-cpu-moe 20.'), extra));
  const lanI = el('input', { type: 'checkbox' }); lanI.checked = !!r.lan;
  const key = el('input', { type: 'text', value: r.apiKey || '', placeholder: T('leer = ohne Schlüssel'), style: { width: '100%' } });
  lanI.addEventListener('change', async () => {
    if (lanI.checked && !key.value.trim()) toast(T('Tipp: Im Netzwerk einen API-Schlüssel setzen, sonst kann jeder im Netz das Modell nutzen.'), 8000);
    await set({ run: { lan: lanI.checked } });
  });
  key.addEventListener('change', () => set({ run: { apiKey: key.value } }));
  wrap.append(frow(T('Im Netzwerk freigeben'), T('Andere Geräte (z. B. die Android-App oder ein zweiter PC) dürfen die Engine nutzen. Die Firewall muss den Port erlauben.'), el('label', { class: 'switch' }, lanI, el('span'))));
  wrap.append(frow(T('API-Schlüssel'), T('Optional. Wird automatisch in die Verbindung „Eingebaute Engine“ eingetragen.'), key));
  wrap.append(sw('autoStart', T('Beim Programmstart automatisch starten'), T('Startet das zuletzt genutzte Modell, sobald die LLM Box geöffnet wird.')));
  wrap.append(el('div', { class: 'fhint', style: { marginTop: '10px' }, text: T('Änderungen gelten beim nächsten Start eines Modells.') }));
  return wrap;
}
