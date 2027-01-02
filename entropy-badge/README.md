# Commit-rhythm entropy badge

Self-updating SVG badge of LP's commit rhythm, served from this GitHub Pages
site at [`/entropy.svg`](https://thebonhomme.com/entropy.svg). The numbers
live beside it in [`/entropy.json`](https://thebonhomme.com/entropy.json).

The live clock is at [`/entropy-badge/`](https://thebonhomme.com/entropy-badge/).
`/entropy/` is a different page on this site.

The generator is MIT licensed (`entropy-badge/LICENSE`). It uses the GitHub
API only. No third-party badge service.

## What the badge shows

Shannon entropy \( H = -\sum p_i \log_2 p_i \) of commits on the default
branch of non-fork `LeBonhommePharma` repos, with Dependabot and other bots
removed. Times are converted to America/Toronto.

- **Hour of day.** 24 bins. Maximum is \(\log_2 24 = 4.585\) bits.
- **Weekday.** 7 bins. Maximum is \(\log_2 7 = 2.807\) bits.
- **Weekly sparkline.** Hour entropy for each of the last 52 weeks.

Higher H means the rhythm is spread across more hours or days. Lower H means
the rhythm has narrowed. A drop on the sparkline is a collapse, as in a
sprint packed into a few hours.

Headline numbers use a trailing 12-month window. The JSON also stores the
calendar-year 2026 totals used for validation.

The outputs carry counts, never repository names: this repository is public, so
`entropy.json`, `entropy.svg` and the workflow's own log are public too.
`scripts/test_entropy_badge.py` fails if a repository name reaches any of them.

## Embed

GitHub profile README, this site, or any page that can show an image:

```html
<a href="https://thebonhomme.com/entropy-badge/">
  <img src="https://thebonhomme.com/entropy.svg" alt="LP commit rhythm entropy: hour and weekday Shannon entropy in bits, with a 12-month sparkline" width="760" height="360">
</a>
```

Markdown:

```markdown
[![LP commit rhythm entropy](https://thebonhomme.com/entropy.svg)](https://thebonhomme.com/entropy-badge/)
```

The same files are also at
`https://lebonhommepharma.github.io/entropy.svg`.

## Refresh

`.github/workflows/entropy-badge.yml` runs weekly and on
`workflow_dispatch`. It regenerates `entropy.svg` and `entropy.json`, then
lands the commit on protected `main` through `scripts/land-via-pr.sh`.

Local run:

```bash
python3 scripts/entropy_badge.py
python3 scripts/test_entropy_badge.py
```

## Secret for private repos

The default `GITHUB_TOKEN` can read this repository and public repositories.
It cannot list LP's private repos.

To include private non-fork repos, add a repository secret named
`ENTROPY_TOKEN`:

1. GitHub → Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token.
2. Resource owner: `LeBonhommePharma`.
3. Repository access: All repositories.
4. Permissions:
   - Contents: Read-only
   - Metadata: Read-only (required, selected automatically)
5. Save the token as Actions secret `ENTROPY_TOKEN` on
   `LeBonhommePharma/lebonhommepharma.github.io`.

A classic PAT with `repo` scope also works, but a fine-grained read-only
token is the smaller grant. Never put the token in code.

If `ENTROPY_TOKEN` is unset, the workflow falls back to public repos and
records `"scope": "public"` in `entropy.json`.

The landing step still needs the existing bot App credentials documented in
`DEPLOY.md` (`BOT_APP_ID`, `BOT_APP_PRIVATE_KEY`). Those write the badge
commit; they are separate from `ENTROPY_TOKEN`.
