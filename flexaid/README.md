# `/flexaid` → `/flexaid-ds`

FlexAIDΔS has one canonical page: **`https://thebonhomme.com/flexaid-ds/`**.

`flexaid/index.html` is an apex-authored **200 alias**, not a page of its own.
It hands off to `/flexaid-ds/` and keeps the query and hash, the same pattern as
`/transit/` → `/rive/`. GitHub Pages cannot send an HTTP 301.

| Address | Served by | Lands on |
| --- | --- | --- |
| `/flexaid`, `/flexaid/` | `flexaid/index.html` (this alias) | `/flexaid-ds/` |
| `/flexaidds` | `flexaidds.html` (alias) | `/flexaid-ds/` |
| `/flexaidds/`, other capitals | `404.html` alias map | `/flexaid-ds/` |
| `/FlexAIDdS/` | the FlexAIDdS repo's own Pages project site, not this repo | itself |

`flexaidds` is a file, not a folder: a `flexaidds/` folder would collide with
`FlexAIDdS/` on a case-insensitive disk (macOS).

Until this alias, `/flexaid` held a separate "FlexAID · Entropy Docking" landing
(Drug of the Day + beat visual). It is in git history before the commit that
added this file.
