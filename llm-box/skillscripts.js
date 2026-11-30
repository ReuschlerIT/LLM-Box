'use strict';
/* skillscripts.js  –  Skript-Ordner der Skills (Version 1.0.90)

   Einige Skills (Office-Dateien, PDF, Dateien lesen, Strata) nutzen Python-Skripte. Die liegen im Programm unter skill-scripts/.
   Aus dem Programmordner (bei der installierten App ein schreibgeschütztes Archiv) kann Python sie nicht starten. Deshalb kopiert
   die LLM Box sie in den Datenordner (…/skill-scripts) und der Skill setzt beim Laden den vollen Pfad ein. Kopiert wird nur, wenn
   die Version wechselt oder eine Datei fehlt. Eigene Änderungen in diesem Ordner werden bei einem Update überschrieben. */
const fsp = require('fs').promises;
const path = require('path');

const MARK = '.version';

async function ensureScripts(srcDir, destDir, version) {
  let names;
  try { names = (await fsp.readdir(srcDir)).filter((n) => !n.startsWith('.') && /\.(py|md|txt)$/i.test(n)).sort(); }
  catch (e) { return { ok: false, error: 'Skript-Ordner im Programm nicht lesbar: ' + e.message }; }
  if (!names.length) return { ok: false, error: 'Im Programm liegen keine Skripte.' };
  await fsp.mkdir(destDir, { recursive: true });
  let mark = '';
  try { mark = (await fsp.readFile(path.join(destDir, MARK), 'utf8')).trim(); } catch { /* noch nie kopiert */ }
  let missing = false;
  for (const n of names) {
    try { await fsp.access(path.join(destDir, n)); } catch { missing = true; break; }
  }
  if (mark === String(version) && !missing) return { ok: true, dir: destDir, count: names.length, copied: 0 };
  let copied = 0;
  for (const n of names) {
    await fsp.writeFile(path.join(destDir, n), await fsp.readFile(path.join(srcDir, n)));
    copied++;
  }
  await fsp.writeFile(path.join(destDir, MARK), String(version));
  return { ok: true, dir: destDir, count: names.length, copied };
}

module.exports = { ensureScripts };
