#!/usr/bin/env python3
"""Derive the dark-theme ink layer for the PyMOL figure stills.

tokens.css binds the neutral a figure is drawn in to one token:

    --fig-ink: var(--fg)      ligand carbons follow the text colour

The live viewers read that token when they draw. The PyMOL stills cannot: they
were rendered once, for the light theme, so in the dark theme the ligand
carbons sit at about 1.2:1 on the page in an overview and about 3:1 in a
close-up. This script does not redraw anything. For every still it writes an
alpha mask of the ligand-carbon pixels, and the page paints var(--fig-ink)
through that mask in the dark theme only. No colour is stored in a mask: the
ink still comes from tokens.css.

Two families of still, two ways of finding the carbon:

    overviews and the 1STP reference   by colour alone: the carbons are the
                                       light theme's ink, a navy nothing else uses
    close-ups (<PDB>-contact.webp)     by colour inside a guide drawn from the
                                       ligand's own atoms and bonds, which the
                                       geometry file gives in the picture's frame

    python3 scripts/derive-figure-ink.py     write the masks and ink.json

Needs Pillow. Run it whenever a still is re-rendered. ink.json records the
SHA-256 of each still a mask was derived from; scripts/check-molecular-figures.mjs
compares those in CI, so a still that changed without its mask fails the build.
"""
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / 'assets' / 'hero-plate'
MANIFEST = ROOT / 'ink.json'

# Ligand carbon as PyMOL shaded it from the light theme's --fig-ink (#1e293b):
# a dark navy body and, at the centre of each sphere, a grey-blue highlight.
# Nothing else in a still is drawn in these colours. Receptor chains are
# strawberry, and N, O, S and halogens keep their element colours; nitrogen is
# the near miss, and its blue is far more saturated (b - r above 70).
# The two ligand-free posters (7XNA, 7VFS) yield an empty mask under this rule,
# which is the control.
BODY = dict(r=(0, 75), g=(0, 90), b=(0, 135))
GLINT = dict(r=(60, 170))       # highlight: brighter, still nearly neutral
CHROMA_MAX = 70                 # b - r; nitrogen blue starts near 95
GLINT_REACH = 7                 # px window: a highlight must sit on a body
INK_LUMA = 0.299 * 0x1E + 0.587 * 0x29 + 0.114 * 0x3B   # luma of #1e293b
FLOOR = 0.5         # deepest shadow keeps half the ink, about 4.5:1 on the page
FEATHER = 0.8       # px, softens the edge where carbon meets the ribbon
MIN_PIXELS = 40     # fewer carbon pixels than this means no ligand is drawn

# Close-ups. PyMOL drew the ligand as balls and sticks with slate carbons, about
# (87, 99, 148) where lit. Nitrogen is the same hue and only more saturated, and
# its highlights overlap the slate range, so colour alone cannot separate them
# here. The geometry file can: posters/<PDB>.json holds the ligand's atoms and
# bonds in the still's own camera frame (contact.width angstroms across the
# picture). The mask is confined to a guide drawn from the carbon atoms and the
# carbon half of each bond.
ATOM_REACH = 0.60       # angstrom; the spheres were drawn at about 0.5
STICK_REACH = 0.44      # angstrom, full width of the guide along a bond
SLATE_HUE = (146, 186)  # Pillow HSV hue, 206 to 262 degrees
SLATE_SAT = (40, 164)
SLATE_VAL = (0, 180)
SHINE_SAT = (0, 92)     # highlight on a slate sphere: paler and brighter
SHINE_VAL = (150, 256)
SHINE_REACH = 9         # px window: a highlight must sit on a slate body
SLATE_LUMA = 0.299 * 87 + 0.587 * 99 + 0.114 * 148   # luma of a lit carbon
LEVEL = 8               # coverage is stored in steps of 8: half the bytes, no visible banding


def stills():
    posters = sorted(p for p in (ROOT / 'posters').glob('*.webp')
                     if not p.stem.endswith('-contact') and not p.name.endswith('.ink.webp'))
    reference = sorted(p for p in ROOT.glob('1stp-*.webp') if not p.name.endswith('.ink.webp'))
    return posters + reference


def ink_path(still):
    return still.with_name(still.stem + '.ink.webp')


def within(band, lo, hi):
    return band.point(lambda v: 255 if lo <= v < hi else 0)


def both(*masks):
    out = masks[0]
    for m in masks[1:]:
        out = ImageChops.multiply(out, m)
    return out


def mask_for(still):
    im = Image.open(still).convert('RGBA')
    r, g, b, a = im.split()
    # ImageChops.subtract clamps at zero, so each difference is one-sided.
    bluish = both(within(ImageChops.subtract(r, b), 0, 1),
                  within(ImageChops.subtract(b, r), 0, CHROMA_MAX + 1))
    body = both(within(r, *BODY['r']), within(g, *BODY['g']), within(b, *BODY['b']), bluish)
    glint = both(within(r, *GLINT['r']), bluish,
                 within(ImageChops.subtract(r, g), 0, 7), within(ImageChops.subtract(g, r), 0, 36),
                 within(ImageChops.subtract(g, b), 0, 7), within(ImageChops.subtract(b, g), 0, 46),
                 body.filter(ImageFilter.MaxFilter(GLINT_REACH)))
    carbon = both(ImageChops.lighter(body, glint), a.point(lambda v: 255 if v else 0))
    count = sum(carbon.histogram()[1:])
    if count < MIN_PIXELS:
        return None, count
    # PyMOL's shading becomes coverage: a lit carbon takes the full ink, a shaded
    # one lets some of the original show through.
    shade = im.convert('L').point(
        lambda v: round(255 * (FLOOR + (1 - FLOOR) * min(1.0, v / INK_LUMA))))
    core = both(carbon, shade, a)
    # Outside the carbon pixels the mask only feathers, so the ink meets the
    # ribbon with a soft edge instead of a dark fringe.
    edge = ImageChops.multiply(core.filter(ImageFilter.GaussianBlur(FEATHER)), a)
    alpha = Image.composite(core, edge, carbon)
    mask = Image.new('RGBA', im.size, (255, 255, 255, 0))
    mask.putalpha(alpha)
    return mask, count


def closeups():
    return sorted((ROOT / 'posters').glob('*-contact.webp'))


def closeup_mask(still):
    """Mask of the ligand carbons in a close-up, guided by the ligand's own geometry."""
    contact = json.loads(still.with_name(still.stem[:-len('-contact')] + '.json').read_text())['contact']
    im = Image.open(still).convert('RGBA')
    width, height = im.size
    scale = width / contact['width']    # px per angstrom, orthographic
    atoms, bonds = contact['lig']['atoms'], contact['lig']['bonds']

    def px(p):
        return (width / 2 + p[0] * scale, height / 2 - p[1] * scale)

    guide = Image.new('L', im.size, 0)
    draw = ImageDraw.Draw(guide)
    reach = ATOM_REACH * scale
    for atom in atoms:
        if atom[3] == 'C':
            x, y = px(atom)
            draw.ellipse((x - reach, y - reach, x + reach, y + reach), fill=255)
    for i, j in bonds:
        mid = [(atoms[i][k] + atoms[j][k]) / 2 for k in range(3)]
        for end in (atoms[i], atoms[j]):
            if end[3] == 'C':
                draw.line((*px(end), *px(mid)), fill=255, width=max(1, round(STICK_REACH * scale)))
    hue, sat, val = im.convert('RGB').convert('HSV').split()
    a = im.getchannel('A')
    slate = within(hue, *SLATE_HUE)
    body = both(slate, within(sat, *SLATE_SAT), within(val, *SLATE_VAL))
    shine = both(within(sat, *SHINE_SAT), within(val, *SHINE_VAL),
                 ImageChops.lighter(slate, within(sat, 0, 26)),
                 body.filter(ImageFilter.MaxFilter(SHINE_REACH)))
    carbon = both(ImageChops.lighter(body, shine), guide, a.point(lambda v: 255 if v else 0))
    count = sum(carbon.histogram()[1:])
    if count < MIN_PIXELS:
        return None, count
    shade = im.convert('L').point(
        lambda v: round(255 * (FLOOR + (1 - FLOOR) * min(1.0, v / SLATE_LUMA))))
    core = both(carbon, shade, a)
    edge = both(core.filter(ImageFilter.GaussianBlur(FEATHER)), a, guide)
    alpha = Image.composite(core, edge, carbon)
    alpha = alpha.point(lambda v: 0 if v == 0 else min(255, v // LEVEL * LEVEL + LEVEL // 2))
    mask = Image.new('RGBA', im.size, (255, 255, 255, 0))
    mask.putalpha(alpha)
    return mask, count


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    manifest = {}
    for still, derive in [(s, mask_for) for s in stills()] + [(s, closeup_mask) for s in closeups()]:
        mask, _ = derive(still)
        target = ink_path(still)
        manifest[still.relative_to(ROOT).as_posix()] = {
            'sha256': digest(still),
            'ink': target.relative_to(ROOT).as_posix() if mask else None,
        }
        if mask:
            mask.save(target, 'WEBP', lossless=True, quality=100, method=6)
        elif target.exists():
            target.unlink()
    MANIFEST.write_text(json.dumps(manifest, indent=1, sort_keys=True) + '\n')
    print(f'{len(manifest)} stills, {sum(1 for v in manifest.values() if v["ink"])} ink masks written.')


if __name__ == '__main__':
    main()
