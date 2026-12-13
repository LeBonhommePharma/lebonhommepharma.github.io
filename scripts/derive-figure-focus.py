#!/usr/bin/env python3
"""Write where the ligand sits in each close-up still into posters/index.json.

The homepage opens on the close-up (posters/<PDB>-contact.webp) and names the
ligand with a pointer. index.json already says where the contact residue is in
that picture (`contact`) and where the ligand is in the overview (`point`). This
adds two things about the ligand in the close-up, in the same 1188 x 900 frame
the pointer is drawn in:

    focus        [x, y], the atom the pointer ends on
    focusLabel   "tl", "tr", "bl" or "br", the corner its name is written in

The anchor is an atom, not the centroid. A ring's centroid is a hole, and the
pointer should end on the molecule. It is the ligand atom nearest the centroid
of the ligand's atoms (the lowest index on a tie), projected the way the picture
was rendered: orthographic, contact.width angstroms across the frame, origin at
the centre. posters/<PDB>.json holds those atoms in the picture's own frame.

The corner is the one where the name and its leader line cross the fewest drawn
atoms of the ligand and the contact residue. The page's own rule (the side of
the frame the anchor is on) wins every tie, so a name moves only when it would
otherwise sit on the molecule.

    python3 scripts/derive-figure-focus.py     rewrite index.json

Standard library only. Run it whenever a close-up or its geometry file changes.
scripts/check-molecular-figures.mjs recomputes every anchor in CI, so one that
no longer matches its geometry fails the build.
"""
import json
import math
from pathlib import Path

POSTERS = Path(__file__).resolve().parent.parent / 'assets' / 'hero-plate' / 'posters'
INDEX = POSTERS / 'index.json'
FRAME = (1188, 900)     # the viewBox of the pointer on the page


# The pointer as index.html draws it (drawMarker): where the name ends, where the
# leader bends, and the room a name takes at the phone's larger type size.
LABEL_WIDTH = 400
LABEL_RISE, LABEL_DROP = 34, 8
ATOM_RADIUS = 0.55      # angstrom, a little over the drawn sphere


def anchor(contact):
    atoms = contact['lig']['atoms']
    centre = [sum(a[k] for a in atoms) / len(atoms) for k in range(3)]
    best, nearest = 0, math.inf
    for i, a in enumerate(atoms):
        d = sum((a[k] - centre[k]) ** 2 for k in range(3))
        if d < nearest:
            best, nearest = i, d
    return atoms[best]


def project(contact, atom):
    scale = FRAME[0] / contact['width']
    return (FRAME[0] / 2 + atom[0] * scale, FRAME[1] / 2 - atom[1] * scale)


def leader(x, y, right, top):
    """The pointer's geometry for one corner, as drawMarker computes it."""
    y_end = (90 if right else 196) if top else 810
    x_end = 1100 if right else 86
    dx = min(155, abs(y_end - y) * .75)
    elbow = min(1060, x + dx) if right else max(125, x - dx)
    baseline = y_end + (-19 if top else 45)
    box = ((x_end - LABEL_WIDTH, x_end) if right else (x_end, x_end + LABEL_WIDTH)) \
        + (baseline - LABEL_RISE, baseline + LABEL_DROP)
    return elbow, y_end, x_end, box


def to_segment(p, a, b):
    ax, ay, bx, by = *a, *b
    span = (bx - ax) ** 2 + (by - ay) ** 2
    t = 0 if not span else max(0, min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / span))
    return math.hypot(p[0] - ax - t * (bx - ax), p[1] - ay - t * (by - ay))


def corner(contact, x, y):
    radius = ATOM_RADIUS * FRAME[0] / contact['width']
    discs = [project(contact, a) for a in contact['lig']['atoms'] + contact['res']['atoms']]
    default = (x >= FRAME[0] / 2, y < 520)
    choices = sorted(((r, t) for r in (True, False) for t in (True, False)), key=lambda c: c != default)
    best, least = None, math.inf
    for right, top in choices:
        elbow, y_end, x_end, (x0, x1, y0, y1) = leader(x, y, right, top)
        on_name = sum(1 for cx, cy in discs
                      if x0 - radius < cx < x1 + radius and y0 - radius < cy < y1 + radius)
        on_shelf = sum(1 for d in discs if to_segment(d, (elbow, y_end), (x_end, y_end)) < radius)
        on_slope = sum(1 for d in discs
                       if math.hypot(d[0] - x, d[1] - y) > 2.2 * radius
                       and to_segment(d, (x, y), (elbow, y_end)) < radius)
        cost = 4 * on_name + 2 * on_shelf + on_slope
        if cost < least:
            best, least = (right, top), cost
    return ('t' if best[1] else 'b') + ('r' if best[0] else 'l')


def main():
    index = json.loads(INDEX.read_text())
    written = 0
    for pdb, mark in index.items():
        if not mark:
            continue
        contact = json.loads((POSTERS / f'{pdb}.json').read_text())['contact']
        x, y = project(contact, anchor(contact))
        point = [math.floor(x + 0.5), math.floor(y + 0.5)]
        if not (0 <= point[0] <= FRAME[0] and 0 <= point[1] <= FRAME[1]):
            raise SystemExit(f'{pdb}: the ligand anchor {point} falls outside the close-up')
        rebuilt = {}
        for key, value in mark.items():
            if key in ('focus', 'focusLabel'):
                continue
            rebuilt[key] = value
            if key == 'contact':
                rebuilt['focus'] = point
                rebuilt['focusLabel'] = corner(contact, *point)
        index[pdb] = rebuilt
        written += 1
    INDEX.write_text(json.dumps(index, indent=1) + '\n')
    print(f'{written} close-up anchors written to {INDEX.name}.')


if __name__ == '__main__':
    main()
