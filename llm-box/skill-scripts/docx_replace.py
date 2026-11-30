#!/usr/bin/env python3
"""Text in einem bestehenden Word-Dokument ersetzen, Formatierung bleibt erhalten.

  python docx_replace.py eingabe.docx ausgabe.docx "alt=>neu" ["alt2=>neu2" ...]
  python docx_replace.py eingabe.docx ausgabe.docx --map ersetzungen.json     # {"alt": "neu", ...}
  python docx_replace.py eingabe.docx ausgabe.docx --dry-run "alt=>neu"       # nur zählen

Findet Text auch, wenn Word ihn in mehrere Formatierungs-Abschnitte (Runs) zerlegt hat.
Durchsucht Absätze, Tabellen (auch verschachtelt), Kopf- und Fußzeilen. Die Originaldatei bleibt unverändert.
Gibt je Suchbegriff die Anzahl der Ersetzungen aus. 0 Treffer = Warnung und Exit-Code 2.
"""
import argparse
import json
import sys

import docx


def replace_in_paragraph(p, old, new):
    count = 0
    while True:
        runs = p.runs
        if not runs:
            return count
        texts = [r.text for r in runs]
        full = "".join(texts)
        pos = full.find(old)
        if pos == -1:
            return count
        end = pos + len(old)
        acc = 0
        first = True
        for r, t in zip(runs, texts):
            r_start, r_end = acc, acc + len(t)
            acc = r_end
            if r_end <= pos or r_start >= end:
                continue
            a = max(pos, r_start) - r_start
            b = min(end, r_end) - r_start
            if first:
                r.text = t[:a] + new + t[b:]
                first = False
            else:
                r.text = t[:a] + t[b:]
        count += 1
        if old in new:  # Endlosschleife verhindern
            return count


def iter_paragraphs(container):
    for p in container.paragraphs:
        yield p
    for t in getattr(container, "tables", []):
        for row in t.rows:
            for cell in row.cells:
                yield from iter_paragraphs(cell)


def run(doc, pairs, dry=False):
    result = {k: 0 for k, _ in pairs}
    parts = [doc]
    for s in doc.sections:
        for hf in (s.header, s.footer, s.first_page_header, s.first_page_footer, s.even_page_header, s.even_page_footer):
            parts.append(hf)
    seen = set()
    for part in parts:
        for p in iter_paragraphs(part):
            if p._p in seen:      # Element selbst merken (nicht id()), sonst werden Absätze übersprungen
                continue
            seen.add(p._p)
            for old, new in pairs:
                if dry:
                    result[old] += p.text.count(old)
                else:
                    result[old] += replace_in_paragraph(p, old, new)
    return result


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("pairs", nargs="*", help='"alt=>neu"')
    ap.add_argument("--map")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    pairs = []
    if a.map:
        pairs += list(json.load(open(a.map, encoding="utf-8")).items())
    for s in a.pairs:
        if "=>" not in s:
            sys.exit(f'Ungültig: {s!r}. Format: "alt=>neu"')
        o, n = s.split("=>", 1)
        pairs.append((o, n))
    if not pairs:
        sys.exit("Keine Ersetzungen angegeben")
    d = docx.Document(a.input)
    res = run(d, pairs, a.dry_run)
    if not a.dry_run:
        d.save(a.output)
    miss = 0
    for k, v in res.items():
        print(f"{v:4d} x  {k!r}")
        miss += v == 0
    if miss:
        print(f"WARNUNG: {miss} Suchbegriff(e) nicht gefunden. Schreibweise, Leerzeichen, Groß-/Kleinschreibung prüfen.", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
