#!/usr/bin/env python3
"""Derive the dark-theme ink layer for the PyMOL figure stills.

tokens.css binds the neutral a figure is drawn in to one token:

    --fig-ink: var(--fg)      ligand carbons follow the text colour

The live viewers read that token when they draw. The PyMOL stills cannot: they
were rendered once, in the light theme's ink, so in the dark theme the ligand
carbons sit at about 1.2:1 on the page. This script does not redraw anything.
For every still it writes an alpha mask of the ligand-carbon pixels, and the
page paints var(--fig-ink) through that mask in the dark theme only. No colour
is stored in a mask: the ink still comes from tokens.css.

    python3 scripts/derive-figure-ink.py     write the masks and ink.json

Needs Pillow. Run it whenever a still is re-rendered. ink.json records the
SHA-256 of each still a mask was derived from; scripts/check-molecular-figures.mjs
compares those in CI, so a still that changed without its mask fails the build.
"""
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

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


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    manifest = {}
    for still in stills():
        mask, _ = mask_for(still)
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
