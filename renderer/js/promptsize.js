'use strict';
/* ══════════════════════════════════════════════════════════════════════════
   promptsize.js  –  Prompt-Aufschlüsselung (Version 1.0.90)

   Klick auf den Kontext-Zähler oben rechts zeigt, woraus der Prompt der nächsten Anfrage besteht (geschätzt, Zeichen / 3,3 wie die App
   sonst auch): Systemprompt, Werkzeug-Definitionen (Dateien, Websuche, Skills, MCP), Skill-Hinweis, Gedächtnis, Projektanweisungen,
   Verlauf und Eingabe. Zweck: Sehen, was Kontext belegt, bevor man an der falschen Stelle spart. Es ändert nichts am Prompt.
   Nicht enthalten: Wissens-Auszüge (kommen je Frage dazu) und die Chat-Vorlage des Servers.
   ══════════════════════════════════════════════════════════════════════════ */

const PSZ_TOK = (n) => Math.ceil((n || 0) / 3.3);

/* Liefert { rows: [{ key, label, tokens, hint? }], total, server } für den Chat. Reine Berechnung, ohne Oberfläche. */
function promptSizeParts(chat) {
  const c = chat || (typeof S !== 'undefined' ? S.chat : null);
  const rows = [];
  if (!c || c.incognito) return { rows, total: 0, server: null };
  const call = (fn, ...a) => { try { return typeof fn === 'function' ? fn(...a) : ''; } catch { return ''; } };
  const sys = call(buildSystem, c, '') || '';
  const part = {
    skills: call(typeof skillSystem === 'function' ? skillSystem : null, c) || '',
    memory: call(typeof owuiSystem === 'function' ? owuiSystem : null, c, '') || '',
    project: (typeof useTools === 'function' && useTools(c) ? call(typeof projSystem === 'function' ? projSystem : null, c) : '') || '',
    auto: call(typeof autoSystem === 'function' ? autoSystem : null, c) || '',
  };
  const rest = Math.max(0, sys.length - Object.values(part).reduce((n, s) => n + s.length, 0));
  const tools = (typeof toolsFor === 'function' ? toolsFor(c) : null) || [];
  const group = { ws: 0, web: 0, skill: 0, mcp: 0 };
  const wsNames = new Set((typeof LLM !== 'undefined' && LLM.WORKSPACE_TOOLS ? LLM.WORKSPACE_TOOLS : []).map((t) => t.function.name));
  for (const t of tools) {
    const name = t && t.function ? t.function.name : '';
    const n = JSON.stringify(t).length;
    if (name === 'use_skill' || name === 'skill_search') group.skill += n;
    else if (name.startsWith('mcp__')) group.mcp += n;
    else if (typeof OWUI_TOOLS !== 'undefined' && OWUI_TOOLS.has(name)) group.web += n;
    else group.ws += n;
  }
  const msgs = c.messages || [];
  const hist = typeof estimateWire === 'function' ? Math.max(0, estimateWire(msgs, '') - estimateWire([], '')) : 0;
  const inp = typeof $ === 'function' && $('#input') && typeof estimateTokens === 'function' ? estimateTokens($('#input').value) + (typeof attachTokens === 'function' ? attachTokens() : 0) : 0;
  const add = (key, label, tokens, hint) => { if (tokens > 0) rows.push({ key, label, tokens, hint }); };
  add('system', 'Systemprompt und Hinweise', PSZ_TOK(rest));
  add('tools-ws', 'Werkzeuge: Dateien und Befehle', PSZ_TOK(group.ws));
  add('tools-web', 'Werkzeuge: Websuche', PSZ_TOK(group.web));
  add('tools-skill', 'Werkzeuge: Skills', PSZ_TOK(group.skill));
  add('tools-mcp', 'Werkzeuge: MCP-Server', PSZ_TOK(group.mcp), 'Jedes aktivierte MCP-Werkzeug schickt seine Beschreibung bei jeder Anfrage mit. Schalte nicht benötigte Werkzeuge unter Einstellungen → MCP-Server aus.');
  add('skills', 'Skill-Hinweis im Prompt', PSZ_TOK(part.skills.length));
  add('memory', 'Gedächtnis und Websuche-Hinweis', PSZ_TOK(part.memory.length), 'Das Gedächtnis steht komplett im Prompt. Alte oder unnötige Einträge zu löschen spart Kontext.');
  add('project', 'Projektanweisungen', PSZ_TOK(part.project.length), 'Die Projektanweisungen (PROJEKT.md) gehen bei jeder Anfrage mit. Kürze sie, wenn sie groß sind.');
  add('auto', 'Autonomer Modus', PSZ_TOK(part.auto.length));
  add('history', 'Verlauf (bisherige Nachrichten)', hist, 'Der Verlauf wächst mit jeder Nachricht. „Kontext leeren“ (Knopf oben) beginnt frisch und nimmt eine Übergabe mit.');
  add('input', 'Eingabefeld und Anhänge', inp);
  const total = rows.reduce((n, r) => n + r.tokens, 0);
  let server = null;
  try { const t = typeof chatTotals === 'function' ? chatTotals(c) : null; server = t && t.last && t.last.promptTokens ? t.last.promptTokens : null; } catch {}
  return { rows, total, server };
}

function promptSizeOpen() {
  const r = promptSizeParts();
  const num = (x) => (typeof fmt !== 'undefined' && fmt.num ? fmt.num(x) : String(x));
  const body = el('div', {});
  if (!r.rows.length) {
    body.append(el('div', { class: 'fhint', text: 'Kein Chat geöffnet oder Inkognito: Es gibt nichts aufzuschlüsseln.' }));
  } else {
    const max = Math.max(...r.rows.map((x) => x.tokens), 1);
    const table = el('table', { class: 'psz-table' });
    for (const x of r.rows) {
      const big = x.hint && (x.tokens >= 5000 || x.tokens / Math.max(1, r.total) >= 0.3);
      table.append(el('tr', {},
        el('td', {}, el('div', { text: x.label }), el('div', { class: 'psz-bar' }, el('i', { style: { width: Math.max(2, Math.round((x.tokens / max) * 100)) + '%' } })), big ? el('div', { class: 'fhint', text: x.hint }) : null),
        el('td', { class: 'num', text: '≈ ' + num(x.tokens) })));
    }
    table.append(el('tr', { class: 'total' }, el('td', { text: 'Summe (geschätzt)' }), el('td', { class: 'num', text: '≈ ' + num(r.total) })));
    body.append(table);
    if (r.server) {
      body.append(el('div', { class: 'fhint', style: { marginTop: '10px' }, text: T(`Zuletzt vom Server gemeldet: ${num(r.server)} Tokens im Prompt.`) }));
      if (r.server > r.total * 1.5 + 500) body.append(el('div', { class: 'fhint', text: 'Der Server meldet deutlich mehr, als die App schätzt. Mögliche Gründe: Wissens-Auszüge, die erst je Frage dazukommen, die Chat-Vorlage des Servers oder große Anhänge in früheren Nachrichten.' }));
    }
    body.append(el('div', { class: 'fhint', style: { marginTop: '8px' }, text: 'Schätzung: Zeichen geteilt durch 3,3. Wissens-Auszüge kommen je Frage dazu und stehen hier nicht drin.' }));
  }
  return openModal({ title: 'Prompt-Aufschlüsselung (geschätzt)', body, buttons: [{ label: 'Schließen', value: null }] });
}

document.addEventListener('click', (e) => {
  const t = e.target;
  if (t && t.closest && t.closest('#ctx-meter') && typeof promptSizeOpen === 'function') promptSizeOpen();
});
