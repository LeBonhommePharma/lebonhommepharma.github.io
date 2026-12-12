# FlexAIDΔS design system — MASTER

Le Bonhomme Pharma · Montréal

One source of truth. The website, NATURaL, ClusterFuck and Exergy all consume
this; none of them defines a colour of its own.

---

## The one rule

**A colour may only be born in `tokens.css`.**

Everything else — the JSON, the JS, the TypeScript types, the Swift for the
Apple apps, the packaged copy under `design/palette-v2/packages/` — is
generated from it by `design-system/emit.mjs`. If you find yourself typing a
hex anywhere else, that is the bug.

```
tokens.css                                    ← authored, by a human
   │
   └── design-system/emit.mjs
         ├── design/palette-v2/packages/flexaidds-tokens/tokens.css   site package
         ├── design-system/dist/tokens.json                           JSON consumers
         ├── design-system/dist/tokens.js · tokens.d.ts               JS / TS
         ├── design-system/dist/BrandColor.swift                      NATURaL
         ├── design-system/dist/ExergyTheme.swift                     Exergy
         └── design-system/dist/BrandColors.xcassets/                 Xcode catalog
```

### Why CSS is the source and not a neutral JSON file

The obvious design is a JSON source that generates CSS. It was rejected because
`tokens.css` already carries the *reasoning* — which quantity each key colour is
bound to, the measured contrast ratio, why firetruck is held to 12px, why
failure text goes darker on a light ground. That prose **is** the design system.
A JSON source would either drop it or re-encode every comment as a `doc` string,
which is transcription — and transcription is precisely how the two copies of
`tokens.css` in this repo drifted apart before any of this existed.

---

## Palette v2 — canonical

Seven key colours. Each is bound to a thermodynamic quantity, and that binding
**is** the system. Never reassign a key colour to a different quantity, and
never introduce an eighth brand hue — it muddies the reading of

    ΔG = ΔH − TΔS − TΔS_vib

| token | hex | quantity | on ink `#08091A` |
|---|---|---|---|
| `--mint` | `#45E0A8` | ΔH · enthalpy · brand primary | 11.73:1 |
| `--violet` | `#8B5CF6` | ΔS · configurational entropy | 4.66:1 |
| `--tangerine` | `#FF9300` | ΔG · free energy · stats | 8.86:1 |
| `--firetruck` | `#F5232B` | T · temperature · hot anchor | 4.85:1 |
| `--aqua` | `#00A2FF` | ΔS_vib · vibrational · tENCoM | 7.15:1 |
| `--strawberry` | `#FF2F92` | receptor · pocket · eyebrows | 5.71:1 |
| `--magnesium` | `#DCDCE4` | baseline · apo · reference line | 14.47:1 |

Ink `#08091A`, text `#E4E3F5`.

Every ratio above is **recomputed** by `check-contrast.mjs` from the WCAG 2.1
relative-luminance formula, not copied from a board. All seven were verified
correct against the values annotated in `tokens.css`.

### v1 names are back-compat only

`--teal`, `--terra` and `--gold` still resolve, as aliases. **New code never
uses them.** They exist so v1 rules keep working, not as a choice.

---

## Contrast is a pair

> A contrast ratio is a property of a **(foreground, background) pair**, never
> of a colour on its own. A ratio quoted without naming its background is not a
> measurement.

**Hue and chroma carry identity. Lightness is free.**

Targets — WCAG 2.1 AA:

| use | ratio |
|---|---|
| body text | 4.5:1 |
| ≥24px, or ≥18.66px bold | 3:1 |
| non-text (borders, icons, focus rings, chart strokes) | 3:1 |

### The light-theme correction

`tokens.css` froze the seven key colours across both themes, so "a chart or an
equation reads the same in either mode". That is right about identity and wrong
about contrast — it froze only one half of the pair. Measured against the
shipped light ground `#f4f6fb`:

    magnesium 1.26 · mint 1.56 · tangerine 2.06 · aqua 2.55

Four of seven below 3:1, the floor for a *border*. In light mode the brand
primary was effectively invisible.

The fix follows the system's own rule — hold hue and chroma, move lightness —
and is **additive**, so nothing that ships today changes:

- `--mint` &c. stay exactly as they are. They are **identity hues**: fills,
  washes, chart bodies, anything on the dark ground.
- `--mint-fg` &c. are new. Use these for anything a person has to **read**:
  text, icons, rules, chart strokes over the page. In dark mode they *are* the
  key colours; only the light theme overrides them.

Solved in OKLCH — the space where holding H and C actually preserves what a
person recognises as "the mint one". In HSL the perceived hue would swing as
lightness drops. Hue moves less than 0.3° in every case.

| token | light value | on `#f4f6fb` | Δhue | chroma kept |
|---|---|---|---|---|
| `--mint-fg` | `#00805B` | 4.58:1 | +0.05° | 74% |
| `--violet-fg` | `#8150E9` | 4.56:1 | +0.14° | 100% |
| `--tangerine-fg` | `#A75E00` | 4.58:1 | −0.24° | 73% |
| `--firetruck-fg` | `#E2001C` | 4.57:1 | +0.00° | 98% |
| `--aqua-fg` | `#0075BB` | 4.56:1 | +0.27° | 79% |
| `--strawberry-fg` | `#DA0078` | 4.57:1 | −0.13° | 95% |
| `--magnesium-fg` | `#706F77` | 4.59:1 | — | 100% |

These are the values `tokens.css` ships, solved at its `fg-solve-target` of
**4.55:1**, a hair above the 4.5 bar so that rounding can never land a twin
under it. `derive-light.mjs --check` holds this table's source to the solver.

Magnesium is near-achromatic (C ≈ 0.006), so its OKLCH hue angle carries no
perceptual meaning; the solver's 5.56° figure is numerical noise, not a visible
change of colour.

To re-solve at another target, change the `/* fg-solve-target: … */` marker in
`tokens.css`, then run `node design-system/derive-light.mjs --write`.

The low-alpha washes (`--mint-10` &c.) deliberately stay built from the bright
hue. As a translucent **background** tint that is correct, and they are never a
foreground.

---

## Appearance twins

`natural/MASTER.md` says light appearance twins live in `BrandColors.xcassets`.
They never existed — all ten colorsets carried a single `universal` entry.

**LP's call: the doc is right and the assets were simply never made.** So the
twins are built and the doc stands.

I had argued the seven key colours should have no twin, because they are
identity hues frozen across themes. That was wrong, and measurably so: the
Session HUD reads `BrandColor.mint` — a Swift literal with no appearance
behaviour — at **182 call sites**, against **zero** uses of the `*Asset`
accessors. The catalog and the HUD are two separate channels. Giving the
catalog a twin cannot move a HUD value, so *"SCI / ΔH / ΔG stay identical
across themes"* and *"the catalog has twins"* were never in tension.

### Derived, not picked

The canonical hex is the **dark** half — every key colour was already measured
against the ink and clears AA there.

The **light** half is solved from it: hue held, lightness moved, chroma shed
only where the sRGB gamut narrows, until the pair clears 4.5:1 against
NATURaL's approved warm ivory `#F3EFE7`. The constraint is the allowance
`scripts/check-design-system.sh` already defines and self-tests — **hue within
3°, lightness must differ, chroma may fall freely but rise no more than 0.05**
— so every twin is provably a relighting of its counterpart rather than a
second colour that happens to look similar.

| colorset | light | on ivory | dark | on ink | Δhue |
|---|---|---|---|---|---|
| BrandBg | `#F3EFE7` | ground | `#08091A` | ground | — |
| BrandMint | `#007C58` | 4.55:1 | `#45E0A8` | 11.73:1 | 0.02° |
| BrandViolet | `#7E4CE6` | 4.51:1 | `#8B5CF6` | 4.66:1 | 0.08° |
| BrandTangerine | `#A25C00` | 4.50:1 | `#FF9300` | 8.86:1 | 0.49° |
| BrandFiretruck | `#DC001B` | 4.51:1 | `#F5232B` | 4.85:1 | 0.00° |
| BrandAqua | `#0071B5` | 4.54:1 | `#00A2FF` | 7.15:1 | 0.32° |
| BrandStrawberry | `#D40074` | 4.52:1 | `#FF2F92` | 5.71:1 | 0.06° |
| BrandMagnesium | `#6D6C74` | 4.52:1 | `#DCDCE4` | 14.47:1 | achromatic |
| BrandFg | `#6C6B7A` | 4.55:1 | `#E4E3F5` | 15.60:1 | 0.18° |
| BrandFgMuted | `#6B698C` | 4.55:1 | `#8D8CB0` | 6.12:1 | 0.93° |
| BrandStateFailText | `#C7363D` | 4.55:1 | `#FF6B6B` | 7.11:1 | 0.12° |

Both halves clear 4.5:1, which also satisfies the 3:1 floors for large text and
non-text. An asset does not know whether its call site renders 12px body or a
28px numeral, so the strictest bar is the only safe assumption.

> **The "on ivory" column is rounded to 2 dp for reading. It is not what the
> guard compares.** `BrandFgMuted` and `BrandStateFailText` previously read
> `#6B6A8D` / 4.50:1 and `#C8373E` / 4.50:1 in this table and were in fact
> 4.497589 and 4.497018 — both strictly below AA. `contrast()` rounded before
> comparing, so the guard agreed with itself and the near-miss could not be
> caught. Fixed at source in `oklch.mjs`: comparisons read the unrounded
> ratio, `fmtRatio` rounds only to print. The two light halves above were
> re-solved and now measure 4.504146 and 4.527539. See the boundary cases in
> `check-colorsets.mjs --self-test`.

`BrandBg` is the declared exception: it **is** the ground, so there is no
foreground to measure it against, and warm ivory is legitimately a different
hue from midnight indigo rather than a relighting of it.

`BrandFg` is the one to watch on hue: `#E4E3F5` has chroma 0.024, barely above
the 0.02 achromatic threshold, so its hue angle is unstable by construction and
the reported Δ swings on a small change in lightness. It read 2.88° when the
light half was solved at the bare 4.5 bar and reads 0.18° now that the body
target is 4.55. Neither is a visible shift — both are the hue of a near-neutral
reported to more precision than it has. The 3° tolerance is doing real work on
the chromatic hues, not on this one.

### The relight rule is directional

"Chroma may fall freely but rise no more than 0.05" only means something
relative to a reference, and the reference is the canonical colour — the dark
half. Read the other way, a light value that legitimately **shed** chroma looks
like one that **gained** it. `BrandTangerine` failed exactly this way during
development: "chroma rose 0.051", when what happened was tangerine shedding
0.051 on the way down to a gamut-limited light value. Same two colours,
opposite verdict, purely from which end the comparison started.
`scripts/check-design-system.sh` starts at the canonical value; so does
`check-colorsets.mjs`. There is a self-test pinning both directions.

### What the canonical light theme does instead

Worth knowing: `tokens.css`'s own light values for text are **not** relightings
of their dark counterparts. `--fg` moves 28.44° of hue between themes and
`--fg-muted` 21.9°. They were designed independently rather than derived, and
they clear contrast comfortably (12.76:1 and 5.19:1 on ivory). This is not a
rule violation — `check-design-system.sh` applies the relight allowance only to
the seven key colours, never to surfaces or text — but it does mean the website
and the catalog reach their light values by different methods. The catalog's
are derived; the website's are drawn.

### The guard

`check-colorsets.mjs` fails on a colorset with no dark twin, on a pair that is
not a relighting, and on either half that misses AA against its own ground. It
was proved to fail on the live NATURaL catalog — all ten missing — before any
asset was written.

Its self-test caught a real bug in its own maths before it ever ran: the sRGB
transfer function had lost its `/255`, so OKLab reported L ≈ 72 and C ≈ 0.92 —
outside the space entirely — every hue angle was noise, and white-on-black
measured 10,498,937:1. That is what motivated `design-system/oklch.mjs`: the
maths had been copied into four files, and one copy was wrong.

## The gold fork

`#C4A359` did not come from nowhere. It is declared in
`NATURaL/BonhommeCore/Sources/BonhommeCore/UI/BrandColor.swift`:

```swift
/// Thermodynamic gold chrome — optional, never a SCI/CTA substitute.
public static let gold: UInt32 = 0xC4A359
```

— in a file headed *"Locked so design-system/natural/MASTER.md and Swift HUD
stay in lockstep"* that links to `thebonhomme.com/tokens.css`, and licensed by
`natural/MASTER.md`: *"Gold is allowed as thermodynamic chrome."*

So the website's `--hp-gold: #C4A359` was **copied from a sibling repo that had
forked the palette**, not invented on the spot. The guard's verdict is
unchanged — it is not a canonical token and does not belong in `index.html` —
but the root cause is a fork with a docstring, not a rogue agent, and a guard
alone would not have prevented it.

<!-- palette-check-ignore-start -->
Gold `#FBBF24` is retired in palette v2. `--gold` survives only as a back-compat
<!-- palette-check-ignore-end -->
alias for **tangerine** (ΔG, `#FF9300`, 8.86:1). ΔG chrome reads tangerine.
Resolving the clause in NATURaL's doc is that repo's change, not this one's.

## Unknown means unknown

An em dash — never a fabricated reading, never a zero standing in for missing
data, never a plausible-looking placeholder. A zero is a measurement. If the
measurement does not exist, say so.

This applies to the tooling too: `check-raw-hex.mjs` exits 2 rather than 0 if it
parses no colours from the token source, and `check-contrast.mjs` fails if it
matches no annotated ratios. A check that silently inspected nothing must never
be able to report a pass.

---

## Scales

| scale | tokens | notes |
|---|---|---|
| spacing | `--sp-1 … --sp-24` | 8-pt soft grid; `--sp-4` = 1rem |
| type size | `--fs-hero … --fs-meta` | 9 steps, 7rem down to 8px |
| weight | `--fw-300 … --fw-700` | |
| tracking | `--tracking-tight … --tracking-meta` | wider as the type gets smaller |
| line height | `--lh-tight … --lh-code` | |
| radius | `--r-xs … --r-pill` | 3 / 6 / 8 / 12 / 9999 |
| motion | `--ease-out`, `--dur-fast … --dur-spectrum` | |

## Type

Four roles, four families, all self-hosted from `/assets/fonts/` and registered
by the `@font-face` block at the top of `tokens.css`. No page needs a font
`<link>` of its own, and nothing is fetched from a third party.

| role | token | family | weights | sets |
|---|---|---|---|---|
| mono | `--font-mono` | JetBrains Mono | 100–800 (axis) | headings, stats, badges, eyebrows, uppercase labels, code and **every number** |
| body | `--font-body` | Manrope | `--fw-body` 500 for prose, 700 for `<strong>` (axis 200–800) | prose, and nothing else |
| display | `--font-display` | Space Grotesk | 500, 700 (axis 300–700) | large display setting: a hero line, a poster title, the Bonhomme wordmark |
| editorial | `--font-editorial` | Instrument Serif *italic* | 400 | one emphasised clause or a pull quote, always `font-style: italic` |

- Mono headings stay. They are the move that defines the brand, and `--font-display`
  does not replace them on `h1`–`h6`; it is opt-in, per element.
- Serif **prose** stays rejected. Instrument Serif is an accent of a few words, never
  a paragraph face.
- SF Pro Display is still in the body stack, after Manrope, because it was the body
  face before. Apple's licence forbids serving it, so it is never `@font-face`'d.
- Each family ships as its variable font cut into Unicode subsets (latin,
  latin-ext, plus greek for Manrope and JetBrains Mono), so one file per script
  covers every weight, and a page downloads only the subsets its text uses.
- Space Grotesk has no Greek. A Δ in display type falls through to Manrope, the next
  family in the stack. Write Δ as U+0394.
- Licences: all four are SIL Open Font License 1.1. The texts are in
  `/assets/fonts/licenses/`; keep them next to the files when copying fonts out.

---

## The Bonhomme mark

The company mark is a cat. It was drawn in a GPT preview and refined into v2 so
that every coloured part carries the quantity its crayon is already bound to: the
face is the equation.

    ΔG = ΔH − TΔS − TΔS_vib

| part | colour | reads as |
|---|---|---|
| nose, a ∇ | `--tangerine` | ΔG: the gradient points down to the free energy, centre of the face |
| upper-left whisker | `--mint` | ΔH |
| lower-left whisker | `--firetruck` | T |
| upper-right whisker | `--violet` | ΔS |
| lower-right whisker | `--aqua` | ΔS_vib |
| head | `--fg` | neutral, so the five quantities read |
| crown | — | an energy well: the ears are two barriers, the head dips into the bound state between them |
| eyes | — | true cut-outs, so the ground shows through on any surface |

No key colour changes quantity, and no new hue is introduced.

Files, all in `/assets/brand/`:

| file | use |
|---|---|
| `bonhomme-mark.svg` | the mark on a dark ground |
| `bonhomme-mark-light.svg` | on a light ground: head `--fg` light, accents in the `-fg` twins |
| `bonhomme-mark-mono.svg` | one colour, follows `currentColor`; eyes and nose are cut-outs |
| `bonhomme-lockup.svg`, `bonhomme-lockup-light.svg` | mark + "Le Bonhomme Pharma" in Space Grotesk 700, outlined so it needs no font |
| `bonhomme-favicon.svg`, `.ico`, `-32.png`, `bonhomme-apple-touch-icon.png`, `bonhomme-icon-512.png` | tab and home-screen sizes |

- At tab size the whiskers drop: under about 32 px they are sub-pixel noise. The
  favicon is head, cut-out eyes and the tangerine nose on an ink tile.
- Keep clear space of one ear width (about a sixth of the mark's height) on every side.
- Never recolour a whisker or the nose to anything but its quantity, never set the
  mark in a single crayon, and never redraw it: use the files.
- The FlexAIDΔS mark and wordmark (`logo-flexaid-ds.svg`, `.brand`) are unchanged.
  The cat is the company; the superposed ligand is the product.
- Favicons: company pages (home, 404, Drug of the Day, periodic, rx) use
  `/assets/brand/bonhomme-favicon.svg`. The FlexAIDΔS product pages (`/flexaid/`,
  `/flexaid-ds/`, `/FlexAIDdS/`, `/entropy-docking/`) keep `favicon-flexaid-ds.svg`.
- Set the wordmark live with `.lbp-wordmark` from `elements.css`: inline the
  mono mark, then the name, in `--font-display` 700.

### Series ramp

Ordered by **energy along the binding coordinate**, not by hue or wavelength —
position in a legend means something thermodynamic, so a series reads as a
reaction path. Six is the ceiling. Firetruck stays out: it is a scalar and a
failure signal, never a data class.

### Temperature ramp

Diverging cool→hot, matching the B-factor convention PyMOL and Chimera use, so
it needs no legend for a crystallographer. The equation's hues stay out of it,
which keeps violet, mint and tangerine meaning ΔS, ΔH and ΔG and nothing else.

### State

Severity reads by brightness, never by yellow. Magenta means caution, pure red
means stop. `--state-fail-text` is lifted to `#FF6B6B` on the ink (7.11:1) and
*darkened* to `#BE123C` on the light ground (5.81:1) — a lift for dark mode
collapses to 2.57:1 on light, which is the same one-half-of-the-pair mistake in
miniature.

### Motion and reduced motion

Honour `prefers-reduced-motion: reduce`. Animation in this system is
communicative — the spectrum flow, the entropy meter, the breathing glow — so
under reduced motion it should settle to its **final** state rather than being
removed, and never simply freeze mid-cycle.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important;
  }
}
```

### Focus

Focus is non-text: 3:1 against what it sits on, in both themes. Never remove the
indicator without replacing it.

```css
:focus-visible {
  outline: 2px solid var(--mint-fg);
  outline-offset: 2px;
}
```

---

## The guards

Two, and they are complements, not duplicates. Both must pass.

### `scripts/check-palette-v2.sh` — the denylist

Names the retired v1 hues and rejects them in every spelling it knows: `#hex`,
`0xhex`, `rgb()`, and 24-bit ANSI triplets. Owned by the wider repo; not
modified here.

> **It does not run on macOS.** It requires `grep -P`, and BSD grep has no PCRE.
> It correctly refuses to run rather than false-passing — but that means it is a
> CI-only check, and you cannot reproduce a failure locally.

### `design-system/check-raw-hex.mjs` — the allowlist

A denylist cannot catch a colour nobody has thought of yet. This is the other
half: **a colour literal is legal only where the design system defines it.**

The concrete escape it exists for: a Cursor agent shipped

```css
--hp-gold: #C4A359;
```

into `index.html`. The denylist matched nothing and was *right* — `#C4A359` is
not a retired v1 colour, it is a brand-new invented one wearing a `--hp-*`
custom property so it reads like a token. It was the wrong question.

Covers `#RRGGBB`, `#RRGGBBAA`, `#RGB`, `0xRRGGBB`, `rgb()`/`rgba()` and
`hsl()`/`hsla()`, all normalised to one canonical key so `rgb(141, 140, 176)`
and `#8D8CB0` are judged as the same colour. Runs anywhere Node runs, including
macOS.

**Baseline.** 125 tracked files already carry raw hex — transit atlas data, the
palette exploration board whose subject *is* the retired hues, third-party build
output. Failing all of them on day one means the guard gets switched off in a
week, which is worse than not shipping it. So known literals are grandfathered
per file in `raw-hex-baseline.json` and the ratchet only tightens: **a file may
lose literals, never gain one.** Nothing is forgiven silently —
`openViolations` records what was deliberately *not* grandfathered, with a note
saying why, and those fail the build.

```bash
node design-system/check-raw-hex.mjs              # scan
node design-system/check-raw-hex.mjs --self-test  # prove the checks can fail
node design-system/check-raw-hex.mjs --reseal     # tighten the baseline
```

### Using it in a consuming repo

It needs only Node, a git worktree, and a token source:

```bash
node design-system/check-raw-hex.mjs \
  --root   /path/to/NATURaL \
  --tokens /path/to/tokens.css \
  --baseline /path/to/NATURaL/.raw-hex-baseline.json
```

### `design-system/check-contrast.mjs`

Recomputes every ratio annotated in `tokens.css` and fails if a comment
disagrees with the colour beside it, then asserts every foreground token against
the ground it is actually used on, in both themes. It then reads
`design/palette-v2/packages/flexaidds-tokens/elements.css` and measures every
colour a rule there asks a person to read, in both themes, so a rule that
reaches for a bare identity hue instead of its `--*-fg` twin fails here rather
than shipping. "Read" means `color` and `-webkit-text-fill-color`, the two
properties that paint glyphs. It also fails if `elements.css` declares a custom
property, because a token redefined there would change what the page paints
while the check measured the `tokens.css` value it shadows. It also fails, rather
than guess, on opacity or a filter, on a background on any rule but `body`, on
a string holding CSS syntax or a backslash escape, and on a theme-scoped rule
that can never match. And it fails if `.state-pass` or `.state-warn` stops
painting, in either theme, the read twin of the hue its state token is bound to.
Text is held against `--bg`; the 1px `--grid-line` the body paints across it is
excluded, and that exclusion is stated in the check's header.

It reads `assets/tui.js` too. The panel injects its own stylesheet as a
`var CSS = [ ... ].join('')` array of string literals, which no `.css` file
holds, so its read colours sat at 1.26–3.92:1 on the light ground while every
other check was green. The check joins the single-quoted literals, with the `//`
comments between them stripped, and measures every colour that paints a glyph
in both themes, on the ground that glyph sits on: the window (`.tui-win`,
`--bg`), the titlebar (`.tui-bar`, `--bg-card` composited over the window,
which matters because dark violet clears on the window and does not on the
bar), or the restore chip (`.tui-restore`, `--bg-card` over the page). Which
ground a class sits on comes from the DOM `tui.js` builds, in a table; a class
that carries text and is not in the table fails. A bare key colour that drops
below the target fails with its selector and its twin (`--mint -> --mint-fg`,
`--state-pass -> --mint-fg`). Fills are left alone (the lights, the meter ramp,
the caret), but a fill that sets a read colour fails. Of the `@media` blocks in
the array, those on width or `prefers-reduced-motion` are read, and every
colour inside one is measured as if it always applied. `@keyframes` may animate
opacity and transform only, and only on a rule that paints no glyph. Anything
else it cannot attribute fails: another at-rule, `prefers-color-scheme`,
nesting, a theme-scoped selector, an unresolvable token, a fallback that is not
its token's dark value, zero rules parsed, or a colour set from script outside
the array (the stage names were inline styles until they became `.tui-s1`–`.tui-s6`).

`--self-test` proves both audits can still fail, against a frozen token model
so that a token regression is reported as the contrast failure it is; CI runs
it as its own step.

### `design-system/emit.mjs --check`

Fails if any generated artifact has drifted from `tokens.css`. This is what
makes "one source of truth" a fact rather than an intention.

---

## Changing a colour

1. Edit `tokens.css`. Nothing else.
2. `node design-system/derive-light.mjs --write` — re-solve the light foreground at
   the `fg-solve-target` marker in `tokens.css` (4.55).
3. `node design-system/emit.mjs` — regenerate every target.
4. `node design-system/check-contrast.mjs` — the annotated ratios must be true.
5. `node design-system/check-raw-hex.mjs` — no colour born outside the source.
6. Commit the source **and** the generated artifacts together.

---

## Known gaps

Stated rather than papered over.

- **No Swift consumer in this repo.** `BrandColor.swift` and `ExergyTheme.swift`
  are generated and typecheck clean against the macOS SDK with SwiftUI, but
  `NATURaL/` and `Exergy/` here are marketing sites, not the Apple apps. The
  apps live in sibling repos under `~/Projects/` — `NATURaL/` already has its
  own hand-written `BonhommeCore/.../UI/BrandColor.swift`, so adopting the
  generated one is a rename-and-reconcile in that repo, not a drop-in.
- **The asset catalog is not compile-verified.** `actool` is unavailable on this
  machine (Command Line Tools only, no full Xcode), so the generated
  `BrandColors.xcassets` has not been through Xcode. What *is* verified: every
  `Contents.json` parses and carries exactly the two expected entries, and the
  single-entry form this generator emits was byte-identical to the one Xcode
  itself wrote before twins were added. That is good evidence of format, not
  proof of compilation.
- **Nobody reads the catalog yet.** NATURaL has 182 literal `BrandColor.<key>`
  call sites and zero uses of the `*Asset` accessors, so the twins are correct
  and currently unexercised. They become load-bearing when the app adopts the
  accessors or drops `.preferredColorScheme(.dark)`.
- **ClusterFuck is not present here**, so it consumes nothing yet. It does have
  its own `design-system/clusterfuck/MASTER.md` in a sibling repo, unreviewed
  by this pass.
- **`index.html` carries a parallel `--hp-*` layer.** It is mostly not a fork:
  nearly every entry aliases a canonical token with a fallback
  (`--hp-violet: var(--violet, #8B5CF6)`). `--hp-gold` was the one entry that
  invented a colour, and it now aliases `--hp-tangerine` — ΔG, which is the
  correct binding for a card whose kicker reads "Remaining work". The rest of
  the layer is grandfathered pending a reconciliation that was out of scope.
- **The denylist guard cannot run on macOS** (see above).
- **P3 / wide-gamut is not addressed.** Everything here is sRGB.
