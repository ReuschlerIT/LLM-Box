'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const streams = new Map();
const jobs = new Map();
ipcRenderer.on('strata:event', (_e, msg) => {
  const cb = jobs.get(msg.id);
  if (!cb) return;
  if (msg.type === 'end' || msg.type === 'error') jobs.delete(msg.id);
  cb(msg);
});
ipcRenderer.on('llm:event', (_e, msg) => {
  const cb = streams.get(msg.id);
  if (!cb) return;
  if (msg.type === 'end' || msg.type === 'error') streams.delete(msg.id);
  cb(msg);
});

const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a);

// Live-Ausgabe laufender Programme (run_command / install_tool)
const execCbs = new Map();
ipcRenderer.on('sys:event', (_e, msg) => {
  const cb = execCbs.get(msg.id);
  if (cb) cb(msg);
});
const sbxCbs = new Set();   // V91: Ereignisse der Sandbox (Konsole, Liste)
ipcRenderer.on('sbx:event', (_e, msg) => { for (const cb of sbxCbs) { try { cb(msg); } catch {} } });
const engCbs = new Set();   // V92: Ereignisse der eingebauten Engine (Downloads, Server, Protokoll)
ipcRenderer.on('engine:event', (_e, msg) => { for (const cb of engCbs) { try { cb(msg); } catch {} } });
const conCbs = new Set();   // V94: Ereignisse der KI-Console (alle Befehle)
ipcRenderer.on('console:event', (_e, msg) => { for (const cb of conCbs) { try { cb(msg); } catch {} } });
const withLive =(ch) => (o, cb) => {
  if (cb && o && o.id) execCbs.set(o.id, cb);
  return inv(ch, o).finally(() => { if (o && o.id) execCbs.delete(o.id); });
};

contextBridge.exposeInMainWorld('api', {
  discover: { scan: (o) => inv('discover:scan', o) },
  searx: { status: (o) => inv('searx:status', o), start: (o) => inv('searx:start', o), stop: () => inv('searx:stop') },
  store: { get: (n) => inv('store:get', n), set: (n, d) => inv('store:set', n, d) },
  chats: {
    list: () => inv('chats:list'),
    load: (id) => inv('chats:load', id),
    save: (chat, meta) => inv('chats:save', chat, meta),
    delete: (id) => inv('chats:delete', id),
    deleteAll: () => inv('chats:deleteAll'),
    importPick: () => inv('chats:importPick'),
  },
  files: {
    pick: (mode, lim) => inv('files:pick', mode, lim),
    read: (paths, lim) => inv('files:read', paths, lim),
    pickFolder: (title) => inv('folder:pick', title),
    saveAs: (o) => inv('file:saveAs', o),
    savePdf: (o) => inv('file:savePdf', o),
    pathOf: (file) => {
      try {
        return webUtils.getPathForFile(file);
      } catch {
        return '';
      }
    },
  },
  cfg: { pick: () => inv('cfg:pick'), ctx: (f) => inv('cfg:ctx', f) },
  ws: {
    list: (o) => inv('ws:list', o),
    tool: (o) => inv('ws:tool', o),
    abortAll: (owner) => inv('ws:abort', owner),
    mkdir: (o) => inv('ws:mkdir', o),
  },
  mcp: {
    sync: (cfgs) => inv('mcp:sync', cfgs),
    list: () => inv('mcp:list'),
    connect: (id) => inv('mcp:connect', id),
    restart: (id) => inv('mcp:restart', id),
    stop: (id) => inv('mcp:stop', id),
    refresh: (id) => inv('mcp:refresh', id),
    probe: (cfg) => inv('mcp:probe', cfg),
    call: (o) => inv('mcp:call', o),
  },
  strata: {
    run: (req, cb) => {
      jobs.set(req.id, cb);
      return inv('strata:run', req);
    },
    abort: (id) => inv('sys:abort', id),
  },
  sys: {
    exec: withLive('sys:exec'),
    install: withLive('sys:install'),
    installCmd: (o) => inv('sys:installCmd', o),
    which: (o) => inv('sys:which', o),
    abort: (id) => inv('sys:abort', id),
  },
  fetch: (req) => inv('llm:fetch', req),
  stream: (req, cb) => {
    streams.set(req.id, cb);
    return inv('llm:stream', req);
  },
  abort: (id) => inv('llm:abort', id),
  openExternal: (u) => inv('shell:openExternal', u),
  live: {
    start: (o) => inv('live:start', o),
    stop: () => inv('live:stop'),
    status: () => inv('live:status'),
    config: (o) => inv('live:config', o),
    onCmd: (cb) => ipcRenderer.on('live:cmd', (_e, m) => cb(m)),
    push: (evt) => ipcRenderer.send('live:push', evt),
    onResync: (cb) => ipcRenderer.on('live:resync', () => cb()),
  },
  openPath: (p) => inv('shell:openPath', p),
  showItem: (p) => inv('shell:showItem', p),
  power: { keepAwake: (on) => inv('power:keepAwake', !!on) },
  skills: { scripts: () => inv('skills:scripts') },   // V90: Skript-Ordner der Skills
  sandbox: {   // V91: Sandbox (Container) für die KI
    detect: (force) => inv('sbx:detect', { force }), config: (c) => inv('sbx:config', c), list: () => inv('sbx:list'),
    create: (o) => inv('sbx:create', o), power: (o) => inv('sbx:power', o), update: (o) => inv('sbx:update', o),
    remove: (o) => inv('sbx:remove', o), removeAll: () => inv('sbx:removeAll'), exec: withLive('sbx:exec'),
    put: (o) => inv('sbx:put', o), get: (o) => inv('sbx:get', o), copy: (o) => inv('sbx:copy', o),
    pin: (o) => inv('sbx:pin', o), lock: (o) => inv('sbx:lock', o), stop: (o) => inv('sbx:stop', o), log: (name) => inv('sbx:log', { name }),
    onEvent: (cb) => { sbxCbs.add(cb); return () => sbxCbs.delete(cb); },
  },
  engine: {   // V92: eingebaute Engine (llama.cpp) und Modelle von Hugging Face
    status: (o) => inv('engine:status', o), setCfg: (o) => inv('engine:setCfg', o), checkUpdate: () => inv('engine:checkUpdate'),
    install: (o) => inv('engine:install', o), remove: () => inv('engine:remove'), cancel: (id) => inv('engine:cancel', { id }), clearJobs: () => inv('engine:clearJobs'), dismissJob: (id) => inv('engine:dismissJob', { id }),
    addEngine: (type) => inv('engine:addEngine', { type }), saveEngine: (o) => inv('engine:saveEngine', o), selectEngine: (id) => inv('engine:selectEngine', { id }),
    delEngine: (id) => inv('engine:delEngine', { id }), testEngine: (id) => inv('engine:testEngine', { id }),
    hfSearch: (o) => inv('engine:hfSearch', o), hfFiles: (repo) => inv('engine:hfFiles', { repo }), hfDownload: (o) => inv('engine:hfDownload', o),
    models: () => inv('engine:models'), deleteModel: (file) => inv('engine:deleteModel', { file }), addFile: () => inv('engine:addFile'),
    pickModelsDir: () => inv('engine:pickModelsDir'), openDir: (which) => inv('engine:openDir', { which }),
    start: (o) => inv('engine:start', o), stop: () => inv('engine:stop'), log: () => inv('engine:log'),
    onEvent: (cb) => { engCbs.add(cb); return () => engCbs.delete(cb); },
  },
  console: {   // V94: KI-Console – alle laufenden Befehle live, mit Eingriff
    list: () => inv('console:list'), keepInput: (on) => inv('console:keepInput', !!on),
    input: (id, text, eol) => inv('console:input', { id, text, eol }), eof: (id) => inv('console:eof', { id }),
    kill: (id) => inv('console:kill', { id }), extend: (id, sec) => inv('console:extend', { id, sec }),
    note: (id, text) => inv('console:note', { id, text }), clear: () => inv('console:clear'),
    run: (o) => inv('console:run', o),
    onEvent: (cb) => { conCbs.add(cb); return () => conCbs.delete(cb); },
  },
  appInfo: () => inv('app:info'),
  transfer: { info: () => inv('transfer:info'), pack: (json) => inv('transfer:pack', json), wsFiles: (o) => inv('transfer:wsFiles', o), serveStart: (o) => inv('transfer:serveStart', o), serveStop: () => inv('transfer:serveStop') },
  sync: { get: () => inv('sync:get'), setDir: (d) => inv('sync:setDir', d), migrate: () => inv('sync:migrate'), setEvery: (ms) => inv('sync:setEvery', ms) },
  /* Windows-Freigabe als Workspace. getCreds liefert bewusst KEIN Passwort zurueck, nur hasPass –
     genau wie auf Android. credsForExport holt es ausschliesslich fuer eine ausdruecklich
     gestartete Uebertragung (main.js). */
  smb: {
    getCreds: (host) => inv('smb:getCreds', host),
    saveCreds: (o) => inv('smb:saveCreds', o),
    test: (p) => inv('smb:test', p),
    credsForExport: (host) => inv('smb:credsForExport', host),
    listHosts: () => inv('smb:listHosts'),
    resolve: (p) => inv('smb:resolve', p),
  },
  // Sofort abgleichen (Fensterfokus): main.js hoert auf 'sync:now' und antwortet mit chats:changed.
  syncNow: () => ipcRenderer.send('sync:now'),
  onChatsChanged: (cb) => ipcRenderer.on('chats:changed', (_e, m) => cb(m)),
  spellSet: (o) => inv('app:spellSet', o),
  gpuGet: () => inv('app:gpuGet'),
  gpuSet: (on) => inv('app:gpuSet', on),
  setWindowTheme: (o) => inv('win:theme', o),
  setWindowMaterial: (m) => inv('win:material', m),
  winControl: (action) => inv('win:control', action),
  onWindowMaximized: (cb) => ipcRenderer.on('win:maximized', (_e, m) => cb(!!m)),
});
