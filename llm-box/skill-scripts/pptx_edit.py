#!/usr/bin/env python3
"""Bestehende PowerPoint-Dateien bearbeiten: Text ersetzen, Folien löschen/verschieben/duplizieren.

  python pptx_edit.py replace  ein.pptx aus.pptx "alt=>neu" ["alt2=>neu2" ...] [--dry-run]
  python pptx_edit.py delete   ein.pptx aus.pptx 3 5          # Folien 3 und 5 löschen (1-basiert)
  python pptx_edit.py move     ein.pptx aus.pptx 4 1          # Folie 4 an Position 1
  python pptx_edit.py duplicate ein.pptx aus.pptx 2           # Folie 2 kopieren (Kopie direkt dahinter)
  python pptx_edit.py list     ein.pptx                       # Folien mit Titel anzeigen

'replace' ersetzt in Textfeldern, Tabellen, gruppierten Formen und Sprechernotizen; Formatierung bleibt
(auch wenn der Text in mehrere Runs zerlegt ist). Meldet Treffer je Begriff; 0 Treffer = Exit-Code 2.
Das Original bleibt unverändert.
"""
import copy
import sys

from pptx import Presentation
from pptx.util import Emu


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
        end, acc, first = pos + len(old), 0, True
        for r, t in zip(runs, texts):
            a_, b_ = acc, acc + len(t)
            acc = b_
            if b_ <= pos or a_ >= end:
                continue
            a, b = max(pos, a_) - a_, min(end, b_) - a_
            if first:
                r.text = t[:a] + new + t[b:]
                first = False
            else:
                r.text = t[:a] + t[b:]
        count += 1
        if old in new:
            return count


def shapes_iter(shapes):
    for sh in shapes:
        yield sh
        if sh.shape_type == 6:  # Gruppe
            yield from shapes_iter(sh.shapes)


def text_frames(slide):
    for sh in shapes_iter(slide.shapes):
        if sh.has_text_frame:
            yield sh.text_frame
        if getattr(sh, "has_table", False) and sh.has_table:
            for row in sh.table.rows:
                for cell in row.cells:
                    yield cell.text_frame
    if slide.has_notes_slide:
        yield slide.notes_slide.notes_text_frame


def cmd_replace(src, dst, pairs, dry):
    prs = Presentation(src)
    res = {o: 0 for o, _ in pairs}
    for slide in prs.slides:
        for tf in text_frames(slide):
            for p in tf.paragraphs:
                for o, n in pairs:
                    res[o] += p.text.count(o) if dry else replace_in_paragraph(p, o, n)
    if not dry:
        prs.save(dst)
    miss = 0
    for k, v in res.items():
        print(f"{v:4d} x  {k!r}")
        miss += v == 0
    if miss:
        print(f"WARNUNG: {miss} Begriff(e) nicht gefunden.", file=sys.stderr)
        sys.exit(2)


def _ids(prs):
    return prs.slides._sldIdLst


def cmd_delete(src, dst, nums):
    prs = Presentation(src)
    lst = _ids(prs)
    items = list(lst)
    for n in sorted(set(int(x) for x in nums), reverse=True):
        if not 1 <= n <= len(items):
            sys.exit(f"Folie {n} existiert nicht (1-{len(items)})")
        prs.part.drop_rel(items[n - 1].rId)
        lst.remove(items[n - 1])
    prs.save(dst)
    print(f"OK: {len(prs.slides)} Folien übrig")


def cmd_move(src, dst, frm, to):
    prs = Presentation(src)
    lst = _ids(prs)
    items = list(lst)
    frm, to = int(frm), int(to)
    if not (1 <= frm <= len(items) and 1 <= to <= len(items)):
        sys.exit(f"Position außerhalb 1-{len(items)}")
    el = items[frm - 1]
    lst.remove(el)
    lst.insert(to - 1, el)
    prs.save(dst)
    print("OK")


def cmd_duplicate(src, dst, num):
    prs = Presentation(src)
    num = int(num)
    if not 1 <= num <= len(prs.slides):
        sys.exit(f"Folie {num} existiert nicht")
    src_slide = prs.slides[num - 1]
    new = prs.slides.add_slide(src_slide.slide_layout)
    for sh in list(new.shapes):
        sh._element.getparent().remove(sh._element)
    for sh in src_slide.shapes:
        new.shapes._spTree.insert_element_before(copy.deepcopy(sh._element), "p:extLst")
    # Beziehungen (Bilder, Diagramme) übernehmen
    for rel in src_slide.part.rels.values():
        if "notesSlide" in rel.reltype or "slideLayout" in rel.reltype:
            continue
        new.part.rels.get_or_add(rel.reltype, rel._target) if not rel.is_external else None
    lst = _ids(prs)
    el = list(lst)[-1]
    lst.remove(el)
    lst.insert(num, el)
    prs.save(dst)
    print("OK: Kopie eingefügt. Hinweis: Enthält die Folie ein Diagramm oder Bild, teilt sich die Kopie diese Objekte mit dem Original. Bei Diagrammen stattdessen die Folie neu aus der JSON-Gliederung bauen.")


def cmd_list(src):
    prs = Presentation(src)
    for i, s in enumerate(prs.slides, 1):
        t = s.shapes.title.text_frame.text if s.shapes.title is not None else "(kein Titel)"
        print(f"{i:3d}. {t}  [{s.slide_layout.name}]")


def main():
    a = sys.argv[1:]
    if len(a) < 2:
        sys.exit(__doc__)
    cmd = a[0]
    if cmd == "list":
        return cmd_list(a[1])
    if len(a) < 3:
        sys.exit(__doc__)
    src, dst, rest = a[1], a[2], a[3:]
    if cmd == "replace":
        dry = "--dry-run" in rest
        rest = [r for r in rest if r != "--dry-run"]
        pairs = []
        for r in rest:
            if "=>" not in r:
                sys.exit(f'Ungültig: {r!r}. Format "alt=>neu"')
            o, n = r.split("=>", 1)
            pairs.append((o, n))
        return cmd_replace(src, dst, pairs, dry)
    if cmd == "delete":
        return cmd_delete(src, dst, rest)
    if cmd == "move":
        return cmd_move(src, dst, *rest[:2])
    if cmd == "duplicate":
        return cmd_duplicate(src, dst, rest[0])
    sys.exit(f"Unbekannter Befehl {cmd!r}\n" + __doc__)


if __name__ == "__main__":
    main()
