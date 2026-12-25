# Deploying Rive (`/rive/`)

`https://thebonhomme.com/rive/` is served by **GitHub Pages from this apex
repo**. The atlas source lives in [`LeBonhommePharma/Transit`] (the GitHub
repo is still named Transit; the public product is **Rive**, to avoid colliding
with the official Transit app).

The published tree is composed by `scripts/publish-transit.mjs` in that repo
and synced here by `.github/workflows/publish-transit.yml`.

## Public URLs

| URL | What it is |
| --- | --- |
| `https://thebonhomme.com/rive/` | Primary. The Rive atlas. |
| `https://thebonhomme.com/rive/watch.html` | Watch companion page. |
| `https://thebonhomme.com/transit/` | 200 alias. Apex-authored redirect to `/rive/`, query and hash preserved. |
| `https://thebonhomme.com/transit/watch.html` | 200 alias to `/rive/watch.html`. |

GitHub Pages cannot emit an HTTP 301, so `/transit/` is a **200 HTML/JS
redirect** (`transit/index.html`, `transit/watch.html`) rather than a second
copy of the 35 MB GTFS tree. Deep asset paths under `/transit/*.js` are not
aliased; bookmarks to the HTML routes are.

## What gets published

| source (`LeBonhommePharma/Transit`) | published as |
| --- | --- |
| `public/Transit/*` | `rive/*` |
| `public/data/` | `rive/data/` |
| `public/l10n/` | `rive/l10n/` |
| `public/favicon.svg` | `rive/favicon.svg` |
| — (apex-local, preserved) | `rive/README.md` |

`publish-transit.yml` rsyncs `--delete` **only** into `rive/`. It does not
touch `transit/` (the alias), `transitA/` (rollback snapshot), or any other
route.

## Pipeline

```
push to Transit main
   └─ (optional) repository_dispatch transit-publish
apex .github/workflows/publish-transit.yml   also: */15 cron, workflow_dispatch
        Gate A  npm test on the Transit checkout
        Gate B  compose + stamp + verify artifact
        rsync --delete into rive/ only, commit
        scripts/land-via-pr.sh: branch bot/transit-<run>-<attempt>, PR,
          wait for every required check, merge, wait for the pages.yml run
          that the merge push starts
   └─ .github/workflows/pages.yml deploys the whole site
        Gate C  fetch https://thebonhomme.com/rive/, assert served bytes == built bytes
        Gate D  assert the other routes, plus /rive/ and /transit/, still return 200
        on failure: git revert -m 1 of the merge, landed through a PR  (rollback)
```

The workflow display name stays **Publish /transit** so Transit's dispatch
event (`transit-publish`) and this repo's `linkcheck.yml` `workflow_run`
trigger keep working without a coordinated rename.

`main` is protected by ruleset **main protection** (id 23746008): every change
arrives through a PR whose required checks are green, with no bypass actors. A
direct `git push origin HEAD:main` is rejected with `GH013`, and a PR opened
with `GITHUB_TOKEN` never starts the required checks. Both bots
(`publish-transit.yml`, `update-flexaidds-stats.yml`) therefore land through
`scripts/land-via-pr.sh` with a GitHub App token. The App's merge is an ordinary
push, so `pages.yml` starts on its own; the script waits for that exact run.

## Bot landing token

**In place since 2026-12-25:** the App is `bonhomme-site-bot`, owned by
`LeBonhommePharma` and installed on this repository only. To replace a lost or
leaked key, make a new one (step 2), store it (step 3), then delete the old one
on the App's page. The full list is for registering the App again.

One-time setup in the GitHub UI, signed in as `LeBonhommePharma` (it handles a
private key, so no workflow or agent does it). `LeBonhommePharma` is a personal
account, not an organization, so the App is registered under that account's
own settings; the `organizations/…` registration URL only works for
organizations.

1. Register the App. This link pre-fills the name, homepage, owner-only
   installation, webhook off and the repository permissions:
   <https://github.com/settings/apps/new?name=bonhomme-site-bot&description=Lands%20site%20bot%20commits%20on%20main%20through%20PRs&url=https://thebonhomme.com&public=false&webhook_active=false&contents=write&pull_requests=write&actions=read&checks=read&statuses=read>

   Before **Create GitHub App**, check the form: **Contents** and **Pull
   requests** read and write; **Actions**, **Checks** and **Commit statuses**
   read-only (Metadata read-only is automatic); **Webhook → Active** unchecked;
   installable **Only on this account**. If the name is taken, any name works:
   the workflows use the App ID, never the name.
2. On the App's page: note the numeric **App ID** (not the Client ID). Make a
   private key under **Credentials** → **Key pairs** → **New key** (on the older
   layout, **Generate a private key** at the bottom of the page); it downloads a
   `.pem`. Then **Install App** → `LeBonhommePharma` → **Only select
   repositories** → `lebonhommepharma.github.io`. Without the install, the bots
   get no token.

   GitHub keeps only the public half of the key. The `.pem` exists only as the
   file your browser saves when you click the button; it can't be downloaded
   again. If it's lost, generate another: keys already listed on the page stay
   valid until you delete them.
3. In this repo → Settings → Secrets and variables → Actions: on the
   **Variables** tab, `BOT_APP_ID` = the App ID; on the **Secrets** tab,
   `BOT_APP_PRIVATE_KEY` = the whole `.pem`, `BEGIN` and `END` lines included.
   The same from a terminal: the first command asks for the App ID, the second
   sends the newest `.pem` in `~/Downloads` from the file, with no clipboard:

   ```sh
   gh variable set BOT_APP_ID -R LeBonhommePharma/lebonhommepharma.github.io
   gh secret set BOT_APP_PRIVATE_KEY -R LeBonhommePharma/lebonhommepharma.github.io < "$(ls -t ~/Downloads/*.pem | head -1)"
   ```

   If the browser saved the key somewhere else, `mdfind -name .pem` finds it on
   a Mac; put that path after the `<` instead.

   Check both. The variable must show your App's own ID, and the secret must
   be listed:

   ```sh
   gh variable list -R LeBonhommePharma/lebonhommepharma.github.io
   gh secret list -R LeBonhommePharma/lebonhommepharma.github.io
   ```

   Then delete the `.pem`.

Until both exist, a run with something to publish fails at
**Bot landing token — preflight** naming the missing one; runs with nothing to
publish stay green. The preflight checks the variable first, so a run that
names `BOT_APP_ID` may be missing the secret too. It only checks that both are
set: a wrong App ID, a key from another App, or an App not installed on this
repository fails at the next step, **Bot landing token**, still before anything
is pushed.

Each landing uses a fresh branch `bot/<kind>-<run id>-<attempt>`, so re-runs
never collide. An open bot PR of the same kind left by a failed run is closed
as superseded (its branch is kept).

## Rollback

**Automatic.** If Gate C or D fails after this run's PR merged, the workflow
reverts that merge (`git revert -m 1`, the `rive/` tree only) and lands the
revert through its own PR (`bot/rollback-transit-…`). `/transit/` redirects are not part
of that commit, so they stay put.

**Manual — last verified publish:**

```sh
git -C /Users/lp.more/Projects/lebonhommepharma.github.io fetch origin
git -C /Users/lp.more/Projects/lebonhommepharma.github.io log --oneline origin/main -- rive
```

then revert the publish merge on a branch and open a PR (direct pushes to
`main` are rejected):

```sh
git -C /Users/lp.more/Projects/lebonhommepharma.github.io switch -c revert-rive origin/main
git -C /Users/lp.more/Projects/lebonhommepharma.github.io revert -m 1 --no-edit <merge sha from the log above>
git -C /Users/lp.more/Projects/lebonhommepharma.github.io push -u origin revert-rive
gh pr create -R LeBonhommePharma/lebonhommepharma.github.io --fill
```

**Manual — restore the last known snapshot** (taken before the Astra+PR6 UI
overwrite, and still a complete atlas):

```sh
rsync -a --delete transitA/ rive/
# restore the apex README the rsync would overwrite
git checkout HEAD -- rive/README.md
git add -- rive
git commit -m "Revert /rive to transitA snapshot"
# then push a branch and open a PR, as above
```

**Republish a known-good Transit commit:** Actions → **Publish /transit** →
Run workflow → `ref: <good sha>`.

Do not copy `transitA/` onto `transit/` — that directory is the public alias,
not the app.
