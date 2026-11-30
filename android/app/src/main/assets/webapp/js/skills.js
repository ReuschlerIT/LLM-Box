'use strict';
/* ══════════════════════════════════════════════════════════════════════════
   skills.js  –  Skills (Version 1.0.90)

   Skills sind wiederverwendbare Arbeitsanleitungen (wie die „Skills“ der Claude-Desktop-App): ein Name, eine kurze Beschreibung und die
   ausführliche Anleitung. Damit das Modell nicht jedes Mal alles im Prompt bekommt, gilt „schrittweise Offenlegung“:
     - Suchmodus (Standard seit V90): Im Systemprompt steht nur ein Absatz („es gibt eine Skill-Bibliothek, durchsuche sie“). Die KI ruft
       skill_search (Stichwörter) auf, bekommt passende Namen mit einer Zeile und lädt die Anleitung mit use_skill. Der Prompt bleibt gleich
       klein, egal ob 4 oder 400 Skills vorhanden sind.
     - Listenmodus (wie bis V89): Name und eine Zeile je Skill im Prompt, höchstens 15.
   Die mitgelieferte Bibliothek (renderer/js/skills-lib.js, 28 Skills in Deutsch, Englisch, Französisch) kommt zu den vier Standard-Skills dazu.
   Skills lassen sich anlegen, bearbeiten, ein- und ausschalten, filtern, einzeln, ausgewählt oder alle löschen sowie als SKILL.md importieren
   und exportieren (Format: Kopfzeile --- name: …  description: … ---, danach die Anleitung).
   ══════════════════════════════════════════════════════════════════════════ */

const SKILL_BUILTINS = [
  { key: 'review',
    de: { name: 'code-pruefen', description: 'Code oder Änderungen gründlich prüfen: Fehler, Randfälle, Sicherheit, Lesbarkeit.', body: 'Ziel: Fehler finden, bevor sie wirken.\n1. Lies zuerst die betroffenen Dateien und Änderungen, nicht raten.\n2. Prüfe der Reihe nach: Logikfehler und Randfälle (leere Eingaben, Grenzwerte), Fehlerbehandlung, Sicherheit (Eingaben, Pfade, Geheimnisse), Namen und Lesbarkeit.\n3. Nenne jeden Fund mit Datei:Zeile, kurzer Begründung und einem konkreten Verbesserungsvorschlag.\n4. Sortiere nach Schwere (kritisch, wichtig, Kleinigkeit). Sage klar, was du NICHT geprüft hast.\n5. Ändere nichts, solange der Nutzer es nicht verlangt.' },
    en: { name: 'code-review', description: 'Review code or changes thoroughly: bugs, edge cases, security, readability.', body: 'Goal: find mistakes before they matter.\n1. First read the affected files and changes; do not guess.\n2. Check in order: logic errors and edge cases (empty input, limits), error handling, security (inputs, paths, secrets), naming and readability.\n3. Report every finding with file:line, a short reason and a concrete suggestion.\n4. Sort by severity (critical, important, minor). Say clearly what you did NOT check.\n5. Do not change anything unless the user asks.' },
    fr: { name: 'revue-de-code', description: 'Examiner le code ou les modifications à fond : bogues, cas limites, sécurité, lisibilité.', body: 'Objectif : trouver les erreurs avant qu’elles ne comptent.\n1. Lisez d’abord les fichiers et modifications concernés ; ne devinez pas.\n2. Vérifiez dans l’ordre : erreurs de logique et cas limites (entrées vides, bornes), gestion des erreurs, sécurité (entrées, chemins, secrets), noms et lisibilité.\n3. Indiquez chaque constat avec fichier:ligne, une brève raison et une proposition concrète.\n4. Classez par gravité (critique, important, mineur). Dites clairement ce que vous n’avez PAS vérifié.\n5. Ne modifiez rien sans demande de l’utilisateur.' } },
  { key: 'debug',
    de: { name: 'fehlersuche', description: 'Einen Fehler systematisch eingrenzen und beheben, statt Änderungen zu raten.', body: 'Ziel: Ursache finden, dann gezielt beheben.\n1. Fehlermeldung und erwartetes Verhalten wörtlich festhalten.\n2. Mit search_text und read_file die Stelle finden, an der der Fehler entsteht. Lies den Code, bevor du etwas änderst.\n3. Formuliere höchstens drei Hypothesen und prüfe sie einzeln, die wahrscheinlichste zuerst.\n4. Ändere genau eine Sache pro Versuch und prüfe das Ergebnis. Schlägt ein Ansatz zweimal fehl, wechsle den Ansatz oder frage nach.\n5. Schließe ab mit: Ursache, Änderung (Datei:Zeile), wie du es geprüft hast.' },
    en: { name: 'debugging', description: 'Narrow down and fix a bug systematically instead of guessing changes.', body: 'Goal: find the cause, then fix it precisely.\n1. Write down the error message and expected behaviour verbatim.\n2. Use search_text and read_file to find where the error arises. Read the code before changing anything.\n3. Form at most three hypotheses and test them one by one, most likely first.\n4. Change exactly one thing per attempt and check the result. If an approach fails twice, change the approach or ask.\n5. Finish with: cause, change (file:line), how you verified it.' },
    fr: { name: 'depannage', description: 'Cerner et corriger un bogue méthodiquement au lieu de deviner des modifications.', body: 'Objectif : trouver la cause, puis corriger précisément.\n1. Notez mot pour mot le message d’erreur et le comportement attendu.\n2. Avec search_text et read_file, trouvez l’endroit où l’erreur apparaît. Lisez le code avant de modifier quoi que ce soit.\n3. Formulez trois hypothèses au plus et testez-les une à une, la plus probable d’abord.\n4. Ne changez qu’une chose par essai et vérifiez le résultat. Si une approche échoue deux fois, changez d’approche ou demandez.\n5. Terminez par : cause, modification (fichier:ligne), comment vous l’avez vérifié.' } },
  { key: 'research',
    de: { name: 'recherche', description: 'Eine Frage mit Quellen recherchieren und belegt beantworten (braucht Websuche).', body: 'Ziel: belegte Antwort statt Vermutung.\n1. Zerlege die Frage in 2 bis 4 Suchanfragen und nutze web_search.\n2. Öffne nur die wichtigsten Treffer mit fetch_url und lies sie, bevor du sie zitierst.\n3. Gib jede Aussage mit Quelle (Adresse) an. Widersprüche zwischen Quellen nennst du offen.\n4. Trenne klar: gesichert, wahrscheinlich, unklar. Erfinde keine Zahlen, Zitate oder Adressen.\n5. Schließe mit einer kurzen Zusammenfassung und einer Liste der Quellen.' },
    en: { name: 'research', description: 'Research a question with sources and answer with evidence (needs web search).', body: 'Goal: an evidenced answer instead of a guess.\n1. Split the question into 2 to 4 search queries and use web_search.\n2. Open only the most important hits with fetch_url and read them before you cite them.\n3. Give every statement with its source (address). Name contradictions between sources openly.\n4. Separate clearly: established, likely, unclear. Do not invent numbers, quotes or addresses.\n5. Finish with a short summary and a list of sources.' },
    fr: { name: 'recherche', description: 'Rechercher une question avec des sources et répondre de façon étayée (nécessite la recherche web).', body: 'Objectif : une réponse étayée plutôt qu’une supposition.\n1. Découpez la question en 2 à 4 requêtes et utilisez web_search.\n2. N’ouvrez que les résultats les plus importants avec fetch_url et lisez-les avant de les citer.\n3. Donnez chaque affirmation avec sa source (adresse). Signalez ouvertement les contradictions entre sources.\n4. Séparez clairement : établi, probable, incertain. N’inventez ni chiffres, ni citations, ni adresses.\n5. Terminez par un bref résumé et la liste des sources.' } },
  { key: 'startproject',
    de: { name: 'projekt-aufsetzen', description: 'Ein neues Projekt sinnvoll strukturieren: Ordner, PROJEKT.md, erste Schritte.', body: 'Ziel: ein aufgeräumtes Projekt, in dem später nichts durcheinandergerät.\n1. Kläre mit ask_user knapp das Ziel, die Sprache oder das Werkzeug und das gewünschte Ergebnis, falls das nicht klar ist.\n2. Lege eine einfache Struktur an (z. B. src/, docs/, out/) und nur die Dateien, die wirklich gebraucht werden.\n3. Trage Ziel und Regeln in PROJEKT.md ein (kurz, höchstens 15 Zeilen).\n4. Nenne am Ende die Struktur als Liste und den ersten sinnvollen Schritt.\n5. Lege alle neuen Dateien in diesem Projektordner ab, nie darüber hinaus.' },
    en: { name: 'project-setup', description: 'Structure a new project sensibly: folders, PROJEKT.md, first steps.', body: 'Goal: a tidy project in which nothing gets mixed up later.\n1. If unclear, briefly clarify with ask_user the goal, the language or tool and the desired result.\n2. Create a simple structure (e.g. src/, docs/, out/) and only the files that are really needed.\n3. Write goal and rules into PROJEKT.md (short, at most 15 lines).\n4. At the end give the structure as a list and the first sensible step.\n5. Put all new files in this project folder, never beyond it.' },
    fr: { name: 'demarrage-projet', description: 'Structurer un nouveau projet de façon sensée : dossiers, PROJEKT.md, premières étapes.', body: 'Objectif : un projet ordonné où rien ne se mélange plus tard.\n1. Si ce n’est pas clair, clarifiez brièvement avec ask_user l’objectif, le langage ou l’outil et le résultat souhaité.\n2. Créez une structure simple (p. ex. src/, docs/, out/) et uniquement les fichiers vraiment nécessaires.\n3. Inscrivez l’objectif et les règles dans PROJEKT.md (court, 15 lignes au plus).\n4. À la fin, donnez la structure sous forme de liste et la première étape utile.\n5. Placez tous les nouveaux fichiers dans ce dossier de projet, jamais au-delà.' } },
].concat(typeof SKILL_LIB !== 'undefined' ? SKILL_LIB : []);   // V90: dazu die mitgelieferte Bibliothek (skills-lib.js)

const SKILL_LANGS = ['de', 'en', 'fr'];
const SKILL_MAX = 8000;   // Zeichen je geladener Anleitung (Schutz für den Kontext; vorher 6000)
const SKILL_HITS = 5;     // Treffer je Suche
const skillLang = () => (SKILL_LANGS.includes(S.settings.uiLang) ? S.settings.uiLang : 'de');
const skillCfg = () => {
  const c = S.settings.skills || (S.settings.skills = { enabled: true, items: [] });
  if (c.mode !== 'list') c.mode = 'search';              // V90: Standard ist die Suche (kein Skill-Text im Prompt)
  if (!Array.isArray(c.removed)) c.removed = [];         // gelöschte Standard-Skills: kommen beim Aktualisieren nicht von selbst zurück
  return c;
};
const skillBuiltin = (it) => (it && it.builtin ? SKILL_BUILTINS.find((x) => x.key === it.builtin) || null : null);

/* Anzeigewerte: Standard-Skills folgen der Sprache, solange sie nicht bearbeitet wurden. */
function skillView(it) {
  if (it.builtin && !it.edited) {
    const b = skillBuiltin(it);
    if (b) return { ...it, ...(b[skillLang()] || b.de) };
  }
  return it;
}
const skillSlug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/* Standard-Skills anlegen. Gelöschte (c.removed) kommen nur zurück, wenn restore gesetzt ist. Liefert die Zahl der neu angelegten. */
function skillSeed(restore) {
  const c = skillCfg();
  if (restore) c.removed = [];
  const have = new Set(c.items.map((i) => i.builtin).filter(Boolean));
  let n = 0;
  for (const b of SKILL_BUILTINS) if (!have.has(b.key) && !c.removed.includes(b.key)) { c.items.push({ id: uid(), builtin: b.key, enabled: true }); n++; }
  return n;
}
/* Skills löschen (Menge von ids). Standard-Skills merken sich als „gelöscht“. */
function skillDelete(ids) {
  const c = skillCfg();
  for (const it of c.items) if (ids.has(it.id) && it.builtin && !c.removed.includes(it.builtin)) c.removed.push(it.builtin);
  const before = c.items.length;
  c.items = c.items.filter((i) => !ids.has(i.id));
  return before - c.items.length;
}

/* Welche Skills in diesem Chat gelten: nur mit Dateizugriff oder wenn „Skills auch im normalen Chat“ an ist.
   Grund: Skills brauchen das Werkzeug use_skill. Modelle ohne Werkzeug-Unterstützung würden im normalen Chat sonst Fehler melden. */
const skillsFor = (chat) => {
  const c = skillCfg();
  if (c.enabled === false) return [];
  if (!(c.plainChat === true || (typeof useTools === 'function' && useTools(chat)))) return [];
  return skillsActive();
};
const skillsActive = () => { const c = skillCfg(); return c.enabled !== false ? c.items.filter((i) => i.enabled !== false).map(skillView).filter((i) => i.name && i.body) : []; };

/* ───── Texte für die KI (je Sprache) ───── */
const SKILL_TOOL_DESC = {
  de: 'Lädt die ausführliche Anleitung (Skill) mit diesem Namen. Rufe es auf, bevor du eine Aufgabe beginnst, zu der ein Skill der Liste passt, und befolge die Anleitung.',
  en: 'Loads the detailed instructions (skill) with this name. Call it before you start a task for which a skill in the list fits, and follow the instructions.',
  fr: 'Charge les instructions détaillées (skill) portant ce nom. Appelez-le avant de commencer une tâche à laquelle correspond un skill de la liste, et suivez les instructions.',
};
const SKILL_USE_DESC = {
  de: 'Lädt die ausführliche Anleitung (Skill) mit diesem Namen (Name aus skill_search). Befolge die Anleitung.',
  en: 'Loads the detailed instructions (skill) with this name (name from skill_search). Follow the instructions.',
  fr: 'Charge les instructions détaillées (skill) portant ce nom (nom issu de skill_search). Suivez les instructions.',
};
const SKILL_SEARCH_DESC = {
  de: 'Durchsucht die Skill-Bibliothek nach Stichwörtern und liefert passende Skills (Name und eine Zeile). Rufe es auf, bevor du eine Aufgabe beginnst, und lade den passenden Skill dann mit use_skill. Ohne Suchbegriff: Liste aller Namen.',
  en: 'Searches the skill library by keywords and returns matching skills (name and one line). Call it before you start a task, then load the matching skill with use_skill. Without a query: list of all names.',
  fr: 'Recherche dans la bibliothèque de skills par mots-clés et renvoie les skills correspondants (nom et une ligne). Appelez-le avant de commencer une tâche, puis chargez le skill adapté avec use_skill. Sans requête : liste de tous les noms.',
};
const SKILL_ARG_DESC = { de: 'Name des Skills aus der Liste', en: 'Name of the skill from the list', fr: 'Nom du skill de la liste' };
const SKILL_QUERY_DESC = { de: 'Stichwörter, z. B. „pdf zusammenfügen“ oder „git push“', en: 'Keywords, e.g. “merge pdf” or “git push”', fr: 'Mots-clés, p. ex. « fusionner pdf » ou « git push »' };
const SKILL_HEAD = {
  de: 'SKILLS: Anleitungen für wiederkehrende Aufgaben. Passt einer zur Aufgabe, lade ihn zuerst mit use_skill und befolge ihn.',
  en: 'SKILLS: instructions for recurring tasks. If one fits the task, load it first with use_skill and follow it.',
  fr: 'SKILLS : instructions pour des tâches récurrentes. Si l’un convient à la tâche, chargez-le d’abord avec use_skill et suivez-le.',
};
/* Suchmodus: nur dieser kurze Hinweis steht im Prompt, nie die Skills selbst. */
const SKILL_SEARCH_HEAD = {
  de: (n) => `SKILLS: Du hast Zugriff auf eine Bibliothek mit ${n} Arbeitsanleitungen (Skills) für wiederkehrende Aufgaben, zum Beispiel Git, Python, Office-Dateien, PDF, Datenbanken, Modellserver. Sie stehen NICHT im Prompt. Bevor du eine Aufgabe beginnst, durchsuche die Bibliothek mit skill_search (kurze Stichwörter), prüfe, ob eine Anleitung passt, und lade sie dann mit use_skill. Passt keine, arbeite ohne Skill.`,
  en: (n) => `SKILLS: You have access to a library of ${n} work instructions (skills) for recurring tasks, for example Git, Python, Office files, PDF, databases, model servers. They are NOT in the prompt. Before you start a task, search the library with skill_search (short keywords), check whether an instruction fits, and then load it with use_skill. If none fits, work without a skill.`,
  fr: (n) => `SKILLS : vous avez accès à une bibliothèque de ${n} instructions de travail (skills) pour des tâches récurrentes, par exemple Git, Python, fichiers Office, PDF, bases de données, serveurs de modèles. Elles ne figurent PAS dans le prompt. Avant de commencer une tâche, recherchez dans la bibliothèque avec skill_search (mots-clés courts), vérifiez si une instruction convient, puis chargez-la avec use_skill. Si aucune ne convient, travaillez sans skill.`,
};
const SKILL_MSG = {
  de: {
    hits: (lines) => `Passende Skills (Name genau übernehmen, dann mit use_skill laden):\n${lines}`,
    none: (q, names) => `Kein Skill passt zu „${q}“. Vorhandene Skills: ${names}. Versuche andere Stichwörter oder arbeite ohne Skill.`,
    all: (n, names) => `Verfügbare Skills (${n}): ${names}. Suche mit skill_search und einem Stichwort, oder lade einen Skill mit use_skill.`,
    missing: (w, names) => `Skill „${w}“ gibt es nicht. Vorhanden: ${names}.`,
    empty: '(keine)',
    noscripts: 'Hinweis: Der Skript-Ordner der LLM Box ist hier nicht verfügbar. Die genannten Skripte `scripts/…` müssten sonst im Arbeitsordner liegen; sage dem Nutzer, dass sie fehlen.',
  },
  en: {
    hits: (lines) => `Matching skills (use the exact name, then load with use_skill):\n${lines}`,
    none: (q, names) => `No skill matches “${q}”. Available skills: ${names}. Try other keywords or work without a skill.`,
    all: (n, names) => `Available skills (${n}): ${names}. Search with skill_search and a keyword, or load a skill with use_skill.`,
    missing: (w, names) => `There is no skill “${w}”. Available: ${names}.`,
    empty: '(none)',
    noscripts: 'Note: The LLM Box script folder is not available here. The scripts named as `scripts/…` would otherwise have to be in the working folder; tell the user they are missing.',
  },
  fr: {
    hits: (lines) => `Skills correspondants (reprenez le nom exact, puis chargez avec use_skill) :\n${lines}`,
    none: (q, names) => `Aucun skill ne correspond à « ${q} ». Skills disponibles : ${names}. Essayez d’autres mots-clés ou travaillez sans skill.`,
    all: (n, names) => `Skills disponibles (${n}) : ${names}. Recherchez avec skill_search et un mot-clé, ou chargez un skill avec use_skill.`,
    missing: (w, names) => `Le skill « ${w} » n’existe pas. Disponibles : ${names}.`,
    empty: '(aucun)',
    noscripts: 'Remarque : le dossier de scripts de la LLM Box n’est pas disponible ici. Les scripts indiqués comme `scripts/…` devraient sinon se trouver dans le dossier de travail ; dites à l’utilisateur qu’ils manquent.',
  },
};

function skillTools(base, chat) {
  if (!skillsFor(chat).length) return base;
  const l = skillLang();
  const use = (desc) => ({ type: 'function', function: { name: 'use_skill', description: desc, parameters: { type: 'object', properties: { name: { type: 'string', description: SKILL_ARG_DESC[l] } }, required: ['name'] } } });
  if (skillCfg().mode === 'list') return [...(base || []), use(SKILL_TOOL_DESC[l])];
  const search = { type: 'function', function: { name: 'skill_search', description: SKILL_SEARCH_DESC[l], parameters: { type: 'object', properties: { query: { type: 'string', description: SKILL_QUERY_DESC[l] } }, required: ['query'] } } };
  return [...(base || []), search, use(SKILL_USE_DESC[l])];
}
/* Hinweis für den Systemprompt. Suchmodus: ein Absatz, egal wie viele Skills es gibt. Listenmodus (wie bis V89): Name und eine Zeile je Skill, höchstens 15. */
function skillSystem(chat) {
  const all = skillsFor(chat);
  if (!all.length) return '';
  const l = skillLang();
  if (skillCfg().mode === 'list') {
    return '\n\n' + SKILL_HEAD[l] + '\n' + all.slice(0, 15).map((s) => `- ${s.name}: ${String(s.description || '').replace(/\s+/g, ' ').slice(0, 140)}`).join('\n');
  }
  return '\n\n' + SKILL_SEARCH_HEAD[l](all.length);
}

/* ───── Suche ───── */
const SK_STOP = new Set(('der die das den dem des ein eine einen einem und oder fur mit von zu im in am an auf ist sind mein meine bitte ' +
  'the a an of and or to for with on is are my me you your please ' +
  'le la les un une des du de et ou pour avec sur dans est sont mon ma mes').split(' '));
const skFold = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
function skStem(w) {                                      // grobes Stemming: Endung ab, dann die ersten 6 Zeichen (Wortstämme, auch in Zusammensetzungen)
  if (w.length > 4) w = w.replace(/(en|er|es|e|s|n)$/, '');
  return w.slice(0, 6);
}
const skStems = (s) => (skFold(s).match(/[a-z0-9]+/g) || []).filter((w) => w.length > 1 && !SK_STOP.has(w)).map(skStem);

/* Durchsucht Name und Beschreibung in ALLEN Sprachen (die KI darf auf Englisch fragen, der Nutzer arbeitet auf Deutsch) und den Text in der aktuellen Sprache. */
function skillSearch(query, limit = SKILL_HITS) {
  const q = [...new Set(skStems(query))];
  if (!q.length) return [];
  const rows = [];
  for (const it of skillCfg().items) {
    if (it.enabled === false) continue;
    const v = skillView(it);
    if (!v.name || !v.body) continue;
    const b = skillBuiltin(it);
    const langs = b ? SKILL_LANGS.map((l) => b[l] || b.de) : [];
    const nameSet = new Set(skStems([v.name, ...langs.map((x) => x.name)].join(' ')));
    const descSet = new Set(skStems([v.description, ...langs.map((x) => x.description)].join(' ')));
    const body = new Map();
    for (const t of skStems(v.body)) body.set(t, (body.get(t) || 0) + 1);
    let score = 0, hit = 0;
    for (const w of q) {
      let s = 0;
      if (nameSet.has(w)) s += 6;
      if (descSet.has(w)) s += 3;
      const n = body.get(w) || 0;
      if (n) s += n >= 4 ? 2 : 1;
      if (s) { hit++; score += s; }
    }
    if (score < 3) continue;                              // nur ein einzelnes Wort im Text: kein Treffer
    rows.push({ name: v.name, description: String(v.description || '').replace(/\s+/g, ' '), score: score + hit * 2 });
  }
  rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return rows.slice(0, limit);
}

/* Skill zu einem Namen finden: exakt, als Kennung, oder Name in einer anderen Sprache (nur eingeschaltete). */
function skillFind(want) {
  const slug = skillSlug(want);
  if (!slug) return null;
  const items = skillCfg().items.filter((i) => i.enabled !== false);
  const views = items.map((it) => ({ it, v: skillView(it) })).filter((x) => x.v.name && x.v.body);
  const hit = views.find((x) => x.v.name === String(want).trim()) || views.find((x) => skillSlug(x.v.name) === slug)
    || views.find((x) => x.it.builtin === String(want).trim())
    || views.find((x) => { const b = skillBuiltin(x.it); return b && SKILL_LANGS.some((l) => skillSlug((b[l] || b.de).name) === slug); });
  return hit ? hit.v : null;
}

/* ───── Skripte der Skills (Python): liegen im Datenordner der App, der Pfad wird beim Laden eingesetzt ───── */
const SKILL_SCRIPT_RE = /\bscripts\/(read_any|docx_from_markdown|docx_replace|preview|pptx_edit|pptx_from_outline|xlsx_helpers|xlsx_inspect|xlsx_recalc|pdf_tools|agent_memory|qwen_json)\.py/g;
const SKILL_SYSPATH_RE = /sys\.path\.insert\(0, "scripts"\)/g;
let SKILL_SCRIPTS;   // undefined = noch nicht abgefragt, '' = nicht verfügbar
async function skillScriptsDir() {
  if (SKILL_SCRIPTS !== undefined) return SKILL_SCRIPTS;
  try {
    const r = typeof api !== 'undefined' && api.skills && api.skills.scripts ? await api.skills.scripts() : null;
    SKILL_SCRIPTS = r && r.ok && r.dir ? String(r.dir) : '';
  } catch { SKILL_SCRIPTS = ''; }
  return SKILL_SCRIPTS;
}
/* scripts/NAME.py -> "VOLLER/PFAD/NAME.py" (mit Anführungszeichen: Pfade mit Leerzeichen; Schrägstriche: gehen unter Windows in Python und cmd) */
function skillPaths(body, dir) {
  const d = String(dir || '').replace(/\\/g, '/').replace(/\/+$/, '');
  return String(body).replace(SKILL_SCRIPT_RE, (m, f) => `"${d}/${f}.py"`).replace(SKILL_SYSPATH_RE, `sys.path.insert(0, "${d}")`);
}
async function skillBody(v) {
  let body = String(v.body);
  if (/\bscripts\/[a-z_]+\.py|sys\.path\.insert\(0, "scripts"\)/.test(body)) {
    const dir = await skillScriptsDir();
    if (dir) body = skillPaths(body, dir);
    else body += '\n\n' + SKILL_MSG[skillLang()].noscripts;
  }
  return body.slice(0, SKILL_MAX);
}

/* Werkzeugaufrufe: skill_search und use_skill (app.js: runTool) */
async function skillRun(tc, base) {
  const l = skillLang();
  const sm = SKILL_MSG[l];
  const all = skillsActive();
  const names = all.map((s) => s.name).join(', ') || sm.empty;
  if (tc.name === 'skill_search') {
    const query = String((tc.args && (tc.args.query || tc.args.q || tc.args.name)) || '').trim();
    if (!skStems(query).length) return { ...base, ok: true, content: sm.all(all.length, names) };
    const hits = skillSearch(query);
    if (!hits.length) return { ...base, ok: true, content: sm.none(query, names) };
    return { ...base, ok: true, content: sm.hits(hits.map((h, i) => `${i + 1}. ${h.name}: ${h.description.slice(0, 160)}`).join('\n')) };
  }
  const want = String((tc.args && tc.args.name) || '').trim();
  const hit = skillFind(want);
  if (!hit) return { ...base, ok: false, content: sm.missing(want, names) };
  return { ...base, ok: true, content: `# ${hit.name}\n\n${await skillBody(hit)}` };
}

/* ───── SKILL.md lesen und schreiben ───── */
function skillParse(text, fallbackName) {
  const t = String(text || '').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t);
  let name = '', description = '', body = t;
  if (m) {
    body = m[2];
    for (const line of m[1].split('\n')) {
      const kv = /^\s*([A-Za-z_-]+)\s*:\s*(.*)$/.exec(line);
      if (!kv) continue;
      const v = kv[2].trim().replace(/^["']|["']$/g, '');
      if (kv[1].toLowerCase() === 'name') name = v;
      else if (kv[1].toLowerCase() === 'description') description = v;
    }
  }
  if (!name) name = skillSlug(fallbackName || 'skill') || 'skill';
  if (!description) description = String(body).trim().split('\n').find((l) => l.trim() && !l.startsWith('#')) || '';
  return { name, description: description.slice(0, 300), body: body.trim() };
}
const skillFile = (s) => `---\nname: ${s.name}\ndescription: ${String(s.description || '').replace(/\n/g, ' ')}\n---\n\n${s.body}\n`;

/* ───── Oberfläche ───── */
function skillEdit(it, done) {
  const v = skillView(it || { name: '', description: '', body: '' });
  const name = el('input', { type: 'text', value: v.name || '', placeholder: 'z. B. code-pruefen' });
  const desc = el('input', { type: 'text', value: v.description || '', placeholder: 'Wann soll das Modell diesen Skill laden? Eine Zeile.' });
  const body = el('textarea', { rows: 12 });
  body.value = v.body || '';
  const m = openModal({
    title: it ? 'Skill bearbeiten' : 'Neuer Skill', wide: true,
    body: el('div', {}, frow('Name', 'Kurz, ohne Leerzeichen (wird dem Modell als Kennung genannt).', name), frow('Beschreibung', 'Eine Zeile: Wann passt der Skill? Sie wird bei der Suche durchsucht (und im Listenmodus immer in den Prompt gelegt), deshalb kurz halten.', desc), frow('Anleitung', 'Wird erst geladen, wenn das Modell den Skill aufruft. Schritt für Schritt, konkret, ohne Ausschweifung.', body, true)),
    buttons: [{ label: 'Abbrechen', value: null }, { label: 'Speichern', primary: true, onClick: (close) => {
      const n = skillSlug(name.value) || name.value.trim();
      if (!n || !body.value.trim()) { toast('Name und Anleitung dürfen nicht leer sein.'); return; }
      close({ name: n, description: desc.value.trim(), body: body.value.trim() });
    } }],
    onClose: (r) => { if (r) done(r); },
  });
  return m;
}

const SKILL_UI = { q: '', sel: new Set() };   // Filtertext und Auswahl (bleiben beim Neuzeichnen erhalten)

function skillsSection() {
  const wrap = el('div', {});
  const c = skillCfg();
  const list = el('div', { class: 'skill-list' });
  const info = el('div', { class: 'fhint skill-count' });
  const master = el('input', { type: 'checkbox', title: 'Alle sichtbaren Skills auswählen' });
  const filter = el('input', { type: 'text', value: SKILL_UI.q, placeholder: 'Skills filtern …' });
  const btnOn = el('button', { class: 'btn sm', text: 'Auswahl einschalten' });
  const btnOff = el('button', { class: 'btn sm', text: 'Auswahl ausschalten' });
  const btnDel = el('button', { class: 'btn sm danger' });
  const btnAll = el('button', { class: 'btn sm danger', text: 'Alle löschen' });

  const shownRows = () => {
    const q = SKILL_UI.q.trim().toLowerCase();
    const rows = c.items.map((it) => ({ it, v: skillView(it) }));
    return q ? rows.filter(({ v }) => `${v.name || ''} ${v.description || ''}`.toLowerCase().includes(q)) : rows;
  };
  const paint = () => {
    const ids = new Set(c.items.map((i) => i.id));
    for (const s of [...SKILL_UI.sel]) if (!ids.has(s)) SKILL_UI.sel.delete(s);   // gelöschte nicht mehr ausgewählt
    const rows = shownRows();
    list.textContent = '';
    rows.forEach(({ it, v }) => {
      const pick = el('input', { type: 'checkbox', title: 'Skill auswählen', 'data-skill-pick': it.id });
      pick.checked = SKILL_UI.sel.has(it.id);
      pick.addEventListener('change', () => { if (pick.checked) SKILL_UI.sel.add(it.id); else SKILL_UI.sel.delete(it.id); paint(); });
      const sw = el('input', { type: 'checkbox' });
      sw.checked = it.enabled !== false;
      sw.addEventListener('change', () => { it.enabled = sw.checked; changed(); paint(); });
      list.append(el('div', { class: 'skill-row', 'data-skill-id': it.id },
        pick,
        el('label', { class: 'switch' }, sw, el('span')),
        el('div', { class: 'skill-main' }, el('b', { text: v.name || '(ohne Name)' }), el('div', { class: 'fhint', text: v.description || '' })),
        el('button', { class: 'btn sm', text: 'Bearbeiten', onclick: () => skillEdit(it, (r) => { Object.assign(it, r, { edited: true }); changed(); paint(); }) }),
        el('button', { class: 'btn sm', text: 'Exportieren', onclick: async () => { const p = await api.files.saveAs({ defaultName: 'SKILL.md', content: skillFile(v) }); if (p) toast(T('Gespeichert:') + ' ' + p, 4000); } }),
        el('button', { class: 'btn sm danger', text: 'Löschen', onclick: async () => { if (await confirmModal('Skill löschen', `„${v.name}“ wird entfernt.`, { okLabel: 'Löschen', danger: true })) { skillDelete(new Set([it.id])); changed(); paint(); } } })));
    });
    if (!rows.length) list.append(el('div', { class: 'fhint', text: c.items.length ? 'Kein Skill passt zum Filter.' : 'Noch keine Skills. Lege einen an oder stelle die Standard-Skills wieder her.' }));
    const nSel = SKILL_UI.sel.size, nOn = c.items.filter((i) => i.enabled !== false).length;
    const pickedHere = rows.filter(({ it }) => SKILL_UI.sel.has(it.id)).length;
    master.checked = rows.length > 0 && pickedHere === rows.length;
    master.indeterminate = pickedHere > 0 && pickedHere < rows.length;
    master.disabled = !rows.length;
    btnDel.textContent = T('Ausgewählte löschen') + ` (${nSel})`;
    btnDel.disabled = btnOn.disabled = btnOff.disabled = !nSel;
    btnAll.disabled = !c.items.length;
    info.textContent = SKILL_UI.q.trim() ? T(`${rows.length} von ${c.items.length} Skills angezeigt · ${nOn} eingeschaltet`) : T(`${c.items.length} Skills · ${nOn} eingeschaltet`);
  };
  filter.addEventListener('input', () => { SKILL_UI.q = filter.value; paint(); });
  master.addEventListener('change', () => { for (const { it } of shownRows()) { if (master.checked) SKILL_UI.sel.add(it.id); else SKILL_UI.sel.delete(it.id); } paint(); });
  const setOn = (on) => { for (const it of c.items) if (SKILL_UI.sel.has(it.id)) it.enabled = on; changed(); paint(); };
  btnOn.addEventListener('click', () => setOn(true));
  btnOff.addEventListener('click', () => setOn(false));
  btnDel.addEventListener('click', async () => {
    const ids = new Set(SKILL_UI.sel);
    if (!ids.size) return;
    if (!(await confirmModal('Ausgewählte Skills löschen', 'Die ausgewählten Skills werden entfernt. Mitgelieferte Skills lassen sich mit „Standard-Skills wiederherstellen“ zurückholen, eigene und importierte nicht.', { okLabel: 'Löschen', danger: true }))) return;
    const n = skillDelete(ids);
    SKILL_UI.sel.clear(); changed(); paint(); toast(T(`${n} Skill(s) gelöscht.`), 3000);
  });
  btnAll.addEventListener('click', async () => {
    if (!c.items.length) return;
    if (!(await confirmModal('Alle Skills löschen', 'Alle Skills werden entfernt, auch die mitgelieferten. Mitgelieferte Skills lassen sich mit „Standard-Skills wiederherstellen“ zurückholen, eigene und importierte nicht.', { okLabel: 'Alle löschen', danger: true }))) return;
    const n = skillDelete(new Set(c.items.map((i) => i.id)));
    SKILL_UI.sel.clear(); changed(); paint(); toast(T(`${n} Skill(s) gelöscht.`), 3000);
  });

  const scriptsInfo = el('div', { class: 'fhint skill-scripts', text: '…' });
  const scriptsBtn = el('button', { class: 'btn sm', text: 'Ordner öffnen', disabled: true });
  skillScriptsDir().then((d) => {
    scriptsInfo.textContent = d || T('Nicht verfügbar (nur Desktop-Fassung)');
    scriptsBtn.disabled = !d;
    scriptsBtn.onclick = () => { try { api.openPath(d); } catch {} };
  });

  wrap.append(
    frow('Skills verwenden', 'Aus: keine Skills und keine zusätzlichen Werkzeuge. An: Die KI kann Skills nutzen, je nach Skill-Modus.', bindSwitch('skills.enabled')),
    frow('Skill-Modus', 'Suche: Im Prompt steht nur ein kurzer Hinweis, dass es eine Skill-Bibliothek gibt. Die KI durchsucht sie mit skill_search und lädt passende Anleitungen mit use_skill. Das kostet fast keinen Kontext, egal wie viele Skills es gibt. Liste: Name und eine Zeile je Skill stehen im Prompt (höchstens 15).', bindSelect('skills.mode', [{ value: 'search', label: 'Suche (empfohlen)' }, { value: 'list', label: 'Liste im Prompt (höchstens 15)' }])),
    frow('Skills auch im normalen Chat', 'Standard: Skills gelten, wenn der Dateizugriff an ist. An: auch ohne Dateizugriff. Das Modell muss dann Werkzeuge (Tool Calling) unterstützen, sonst meldet der Server einen Fehler.', bindSwitch('skills.plainChat')),
    frow('Skript-Ordner', 'Einige Skills (Office-Dateien, PDF, Strata) nutzen Python-Skripte. Die LLM Box legt sie beim Start in diesen Ordner und trägt den Pfad beim Laden eines Skills automatisch ein. Eigene Änderungen werden bei einem Update überschrieben.', el('div', { class: 'row-gap' }, scriptsInfo, scriptsBtn)),
    el('div', { class: 'skill-bar' },
      el('label', { class: 'skill-all' }, master, el('span', { text: 'Alle auswählen' })),
      filter,
      btnOn, btnOff, btnDel, btnAll),
    info,
    list,
    el('div', { class: 'row-gap', style: { padding: '10px 0', flexWrap: 'wrap' } },
      el('button', { class: 'btn sm primary', text: 'Neuer Skill …', onclick: () => skillEdit(null, (r) => { c.items.push({ id: uid(), enabled: true, ...r }); changed(); paint(); }) }),
      el('button', { class: 'btn sm', text: 'SKILL.md importieren …', onclick: async () => {
        const r = await api.files.pick('files', fileLimits());
        if (!r || !r.files || !r.files.length) return;
        let n = 0;
        for (const f of r.files) { if (f.kind !== 'text' || !f.text) continue; const s = skillParse(f.text, String(f.name || '').replace(/\.[^.]+$/, '')); if (s.body) { c.items.push({ id: uid(), enabled: true, ...s }); n++; } }
        changed(); toast(n ? `${n} Skill(s) importiert.` : 'Keine lesbare SKILL.md gefunden.', 3500); paint();
      } }),
      el('button', { class: 'btn sm', text: 'Standard-Skills wiederherstellen', onclick: () => { skillSeed(true); changed(); paint(); toast('Standard-Skills sind wieder vorhanden.', 3000); } })),
    el('div', { class: 'fhint', style: { paddingBottom: '6px' }, text: 'Format von SKILL.md: Kopfzeile mit name und description zwischen zwei Zeilen „---“, danach die Anleitung. So lassen sich auch Skills aus anderen Programmen übernehmen.' })
  );
  paint();
  return wrap;
}
