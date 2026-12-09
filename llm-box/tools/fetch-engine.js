'use strict';
/* Lädt die Engine (llama.cpp, llama-server) in den Ordner „engine/“, damit sie in die gebaute App
   mitgeliefert wird (package.json → build.extraResources). Ohne diesen Schritt funktioniert die App
   trotzdem: Sie lädt die Engine dann beim ersten Öffnen von „Modelle“ selbst.

   Aufruf:  node tools/fetch-engine.js [--backend vulkan|cpu|cuda|rocm|sycl|metal] [--tag b12948]
   Standard: Vulkan (Windows/Linux, läuft auf NVIDIA, AMD und Intel und fällt ohne GPU auf die CPU zurück),
   Metal auf dem Mac. CUDA ist schneller auf NVIDIA, aber rund 600 MB groß: Das lädt die App bei Bedarf selbst. */

const fs = require('fs');
const path = require('path');
const E = require('../engine');

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def; };
const backend = arg('backend', process.platform === 'darwin' ? 'metal' : 'vulkan');
const tag = arg('tag', '');
const out = path.join(__dirname, '..', 'engine');

(async () => {
  console.log(`Engine: llama.cpp · ${process.platform}/${process.arch} · ${backend}${tag ? ' · ' + tag : ''}`);
  const rels = (await E.getJson(E.GH_RELEASES, { Accept: 'application/vnd.github+json' })).filter((r) => !r.draft && r.assets && r.assets.length > 3);
  const rel = tag ? rels.find((r) => r.tag_name === tag) : rels.find((r) => E.pickAssets(r, backend, 999));
  if (!rel) throw new Error('Kein passendes Release gefunden.');
  const a = E.pickAssets(rel, backend, 999);
  if (!a) throw new Error(`Release ${rel.tag_name} enthält keinen Build für ${backend}.`);
  const files = [a.main, a.rt].filter(Boolean);
  // alten Inhalt entfernen (LIESMICH bleibt)
  for (const f of fs.existsSync(out) ? fs.readdirSync(out) : []) if (f !== 'LIESMICH.txt') fs.rmSync(path.join(out, f), { recursive: true, force: true });
  const dl = path.join(out, '_download');
  for (const f of files) {
    console.log(`Lade ${f.name} (${(f.size / 1e6).toFixed(0)} MB) …`);
    let last = 0;
    await E.downloadFile(f.url, path.join(dl, f.name), {
      size: f.size, sha256: /^sha256:/i.test(f.digest) ? f.digest.slice(7) : '',
      onProgress: (d, t) => { const p = Math.floor((d / t) * 100); if (p >= last + 10) { last = p; process.stdout.write(` ${p}%`); } },
    });
    process.stdout.write('\n');
  }
  const target = path.join(out, `${rel.tag_name}-${backend}`);
  await E.extract(path.join(dl, a.main.name), target);
  const bin = E.findFile(target, E.EXE, 5);
  if (!bin) throw new Error(`${E.EXE} nicht im Archiv gefunden.`);
  if (a.rt) await E.extract(path.join(dl, a.rt.name), path.dirname(bin));
  fs.rmSync(dl, { recursive: true, force: true });
  if (process.platform !== 'win32') for (const f of fs.readdirSync(path.dirname(bin))) try { fs.chmodSync(path.join(path.dirname(bin), f), 0o755); } catch {}
  fs.writeFileSync(path.join(out, 'engine.json'), JSON.stringify({ tag: rel.tag_name, backend, platform: process.platform, arch: process.arch, cuda: a.cuda || '', binRel: path.relative(out, bin), installedAt: new Date().toISOString(), files: files.map((f) => f.name) }, null, 1));
  const v = await E.run(bin, ['--version'], { cwd: path.dirname(bin), timeout: 30000 });
  console.log((v.out + v.err).trim().split(/\r?\n/).slice(-2).join('\n'));
  console.log(`Fertig: ${path.relative(process.cwd(), bin)}`);
})().catch((e) => { console.error('Fehler: ' + e.message); process.exit(1); });
