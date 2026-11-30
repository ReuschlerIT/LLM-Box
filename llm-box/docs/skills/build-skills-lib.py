#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Erzeugt renderer/js/skills-lib.js aus den SKILL.md-Dateien in docs/skills/de, en und fr (Version 1.0.90).
Aufruf im Programmordner:  python docs/skills/build-skills-lib.py
Die Dateien heißen NN-schluessel.md (NN = Reihenfolge, schluessel = interne Kennung, gleich in allen Sprachen) und haben die Kopfzeile
name / description wie jede SKILL.md. Name und Beschreibung dürfen je Sprache abweichen. Beschreibung höchstens 140 Zeichen
(so viel zeigt die App in der Liste), Anleitung bis etwa 7000 Zeichen (die App lädt bis 8000)."""
import re, glob, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'renderer', 'js', 'skills-lib.js')

def parse(path):
    t = open(path, encoding='utf-8').read().replace('\r\n', '\n')
    m = re.match(r'^---\n(.*?)\n---\n\n?(.*)$', t, re.S)
    fm = dict(re.findall(r'^([a-z]+): (.*)$', m.group(1), re.M))
    return fm['name'], fm['description'], m.group(2).strip('\n')

def main():
    files = {lang: {re.sub(r'^\d+-|\.md$', '', os.path.basename(f)): f for f in sorted(glob.glob(os.path.join(HERE, lang, '*.md')))} for lang in ('de', 'en', 'fr')}
    keys = [re.sub(r'^\d+-|\.md$', '', os.path.basename(f)) for f in sorted(glob.glob(os.path.join(HERE, 'de', '*.md')))]
    out = ["'use strict';",
           '/* skills-lib.js  –  Mitgelieferte Skill-Bibliothek (Version 1.0.90). GENERIERT, nicht von Hand bearbeiten:',
           '   Quellen: docs/skills/de|en|fr, Generator: docs/skills/build-skills-lib.py. 28 Skills in Deutsch, Englisch und Französisch.',
           '   Form wie SKILL_BUILTINS in skills.js: { key, de: { name, description, body }, en: …, fr: … }. Die Anleitung steht nie im Prompt,',
           '   sondern wird erst mit use_skill geladen (skill_search findet sie). Pfade scripts/NAME.py setzt skills.js beim Laden ein. */',
           'const SKILL_LIB = [']
    for k in keys:
        out.append(' {'); out.append('  key: %s,' % json.dumps(k))
        for lang in ('de', 'en', 'fr'):
            f = files[lang].get(k)
            if not f: sys.exit(f'Fehlt: {lang}/{k}')
            n, d, b = parse(f)
            if len(d) > 140: print(f'Warnung: Beschreibung {lang}/{k}: {len(d)} Zeichen (gekürzt angezeigt)')
            out.append('  %s: { name: %s, description: %s, body: %s },' % (lang, json.dumps(n, ensure_ascii=False), json.dumps(d, ensure_ascii=False), json.dumps(b, ensure_ascii=False)))
        out.append(' },')
    out.append('];')
    open(OUT, 'wb').write(('\r\n'.join(out) + '\r\n').encode('utf-8'))
    print(len(keys), 'Skills ->', os.path.normpath(OUT))

if __name__ == '__main__':
    main()
