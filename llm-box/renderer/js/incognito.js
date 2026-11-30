'use strict';
/* incognito.js  –  Inkognito-Modus (Version 1.0.89)

   Ein Klick auf das Geister-Symbol oben rechts startet einen Inkognito-Chat:
   - Nur das Chatfenster ist sichtbar (Seitenleiste, Workspace-Panel, Statuszeile und alle Zusatzknöpfe sind ausgeblendet).
   - Der Chat wird nie gespeichert (weder auf der Platte noch im Verbrauch) und verschwindet beim Beenden oder Schließen der App.
   - Nichts „dahinter“ greift: kein Systemprompt, kein Assistent, keine Werkzeuge (Dateien, Befehle, Unteragenten, Rückfragen,
     Websuche), kein Gedächtnis, keine Wissenssammlungen, keine Skills, keine MCP-Server, kein Projekt, kein autonomer Modus.
   - Es bleiben die Modell-Parameter der Einstellungen und das Anhängen von Dateien (Verbindung und Modell sind ausgeblendet).
   Die Sperren selbst stehen an den zentralen Stellen in app.js (useTools, toolsFor, buildSystem, saveChatNow, generate). */

const isIncog = (chat) => !!((chat || S.chat) && (chat || S.chat).incognito);

function newIncogChat() {
  return { id: uid(), title: 'Neuer Chat', created: Date.now(), updated: Date.now(), connectionId: activeConn().id, model: S.settings.model, messages: [], incognito: true, tools: false, persona: '' };
}

function incogEmpty() {
  return el('div', { class: 'empty incog-empty' },
    el('div', { class: 'incog-ghost', html: icon('ghost', 56, 1.4) }),
    el('h1', { text: 'Inkognito-Chat' }),
    el('p', { text: 'Dieser Chat wird nicht gespeichert und verschwindet, sobald du Inkognito beendest oder die App schließt. Systemprompt, Werkzeuge, Gedächtnis, Wissen, Skills, MCP-Server und Projekte sind ausgeschaltet.' })
  );
}

function incogRenderBanner() {
  const b = $('#incog-banner');
  if (!b) return;
  b.innerHTML = '';
  b.classList.toggle('hidden', !S.incog);
  if (!S.incog) return;
  b.append(
    el('span', { class: 'incog-ico', html: icon('ghost', 15) }),
    el('span', { class: 'incog-txt', text: 'Inkognito-Chat: wird nicht gespeichert, ohne Systemprompt, Werkzeuge und Gedächtnis.' }),
    el('button', { class: 'hint-btn', text: 'Neuer Chat', onclick: () => incogNewChat() }),
    el('button', { class: 'hint-btn', text: 'Beenden', onclick: () => incogExit() })
  );
}

let _incogDocTitle = '';
function incogRenderTitlebar() {
  const t = $('#tb-incog');
  if (!t) return;
  t.innerHTML = '';
  if (S.incog) t.append(el('span', { class: 'tb-incog-ico', html: icon('ghost', 16) }), el('span', { text: 'Inkognito-Chat' }));
  // Linux hat die System-Titelleiste: dort steht der Hinweis im Fenstertitel
  if (S.incog) { if (!_incogDocTitle) _incogDocTitle = document.title; document.title = T('Inkognito-Chat') + ' – ' + _incogDocTitle; }
  else if (_incogDocTitle) { document.title = _incogDocTitle; _incogDocTitle = ''; }
}

function incogUpdateUi() {
  const btn = $('#btn-incog');
  if (btn) {
    btn.classList.toggle('on', !!S.incog);
    btn.title = T(S.incog ? 'Inkognito beenden und zu deinen Chats zurückkehren' : 'Inkognito-Chat starten: wird nicht gespeichert, ohne Systemprompt und Werkzeuge');
  }
  document.body.classList.toggle('incognito', !!S.incog);
  incogRenderBanner();
  incogRenderTitlebar();
}

function incogEnter() {
  if (S.incog) return;
  if (typeof liveLeave === 'function') liveLeave();
  parkLive();
  const ta = $('#input');
  S.incog = { prev: S.chat && !S.chat._live ? S.chat : null, draft: { text: ta.value, att: S.attachments } }; // Entwurf des normalen Chats bleibt erhalten
  ta.value = '';
  S.attachments = [];
  S.chat = newIncogChat();
  S.stick = true;
  incogUpdateUi();
  renderAll();
  autosize();
  renderAttachStrip();
  ta.focus();
}

// Inkognito-Chat verwerfen (ohne Rückkehr): laufende Antwort abbrechen, nichts bleibt zurück
async function incogDiscard() {
  if (!S.incog) return null;
  const c = S.chat;
  const R = c && runOf(c);
  if (R) {
    stopGeneration(R);
    for (let i = 0; i < 40 && runOf(c); i++) await new Promise((r) => setTimeout(r, 50));
  }
  if (c) { DELETED.add(c); UNSENT.delete(c); }
  const st = S.incog;
  S.incog = null;
  S.chat = null;
  S.attachments = [];
  const ta = $('#input');
  ta.value = '';
  incogUpdateUi();
  return st;
}

async function incogExit() {
  if (!S.incog) return;
  const st = await incogDiscard();
  const prev = st && st.prev;
  if (prev && prev.messages && prev.messages.length) await openChat(prev.id);
  else newChat();
  const ta = $('#input');
  if (st && st.draft) {
    ta.value = st.draft.text || '';
    S.attachments = st.draft.att || [];
    autosize();
    renderAttachStrip();
    updateEstimate();
  }
  renderAll();
  ta.focus();
}

// „Neuer Chat“ im Inkognito-Modus: leerer Inkognito-Chat, der alte ist weg
async function incogNewChat() {
  if (!S.incog) return;
  if (S.chat && !S.chat.messages.length) { $('#input').focus(); return; }
  const c = S.chat;
  const R = c && runOf(c);
  if (R) {
    stopGeneration(R);
    for (let i = 0; i < 40 && runOf(c); i++) await new Promise((r) => setTimeout(r, 50));
  }
  if (c) { DELETED.add(c); UNSENT.delete(c); }
  S.chat = newIncogChat();
  S.attachments = [];
  $('#input').value = '';
  S.stick = true;
  renderAll();
  autosize();
  renderAttachStrip();
  updateEstimate();
  $('#input').focus();
}

function incogToggle() { return S.incog ? incogExit() : incogEnter(); }

function incogInit() {
  const btn = $('#btn-incog');
  if (!btn) return;
  btn.innerHTML = icon('ghost', 17);
  btn.addEventListener('click', incogToggle);
  incogUpdateUi();
}
