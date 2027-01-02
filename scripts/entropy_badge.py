#!/usr/bin/env python3
"""Build the commit-rhythm entropy badge for LP (GitHub: LeBonhommePharma).

Shannon entropy H = -sum p_i log2 p_i is computed over hour-of-day (24 bins)
and weekday (7 bins) in America/Toronto. Higher H means commits are spread
across more hours or days. Lower H means the rhythm has narrowed: a collapse,
as in a sprint packed into a few hours.

Reads the GitHub API. ENTROPY_TOKEN, when set, is a fine-grained read-only
PAT that can see private repos. Without it the generator falls back to
GITHUB_TOKEN / GH_TOKEN, then to unauthenticated public reads.

Usage:
    python3 scripts/entropy_badge.py
    python3 scripts/entropy_badge.py --commits-json path.json
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

OWNER = "LeBonhommePharma"
TZ = ZoneInfo("America/Toronto")
HOUR_MAX = math.log2(24)  # 4.58496...
WEEKDAY_MAX = math.log2(7)  # 2.80735...
USER_AGENT = "lebonhommepharma-entropy-badge"

# Colours copied from tokens.css (FlexAID palette v2). SVG images cannot
# load the site stylesheet, so the token values are inlined here.
TOKENS = {
    "bg": "#08091A",
    "fg": "#E4E3F5",
    "muted": "#8D8CB0",
    "violet": "#8B5CF6",  # --violet · entropy
    "mint": "#45E0A8",
    "magnesium": "#DCDCE4",
    "tangerine": "#FF9300",
    "panel": "#111226",
}
TOKENS_TANGERINE = TOKENS["tangerine"]

BOT_LOGINS = {
    "dependabot[bot]",
    "github-actions[bot]",
    "cursoragent",
    "claude",
    "copilot",
    "cursor[bot]",
    "claude[bot]",
    "bonhomme-site-bot[bot]",
    "transit-publish[bot]",
}

ROOT = Path(__file__).resolve().parent.parent
SVG_PATH = ROOT / "entropy.svg"
JSON_PATH = ROOT / "entropy.json"


def github_token() -> tuple[str | None, str]:
    """Return (token, scope_label). Prefer ENTROPY_TOKEN for private repos."""
    entropy = os.environ.get("ENTROPY_TOKEN", "").strip()
    if entropy:
        return entropy, "public+private"
    fallback = (
        os.environ.get("GITHUB_TOKEN", "").strip()
        or os.environ.get("GH_TOKEN", "").strip()
    )
    if fallback:
        return fallback, "public"
    return None, "public"


def redact_repo(text: str) -> str:
    """Replace owner/repo paths with a placeholder.

    This repository is public, so its Actions logs are public too. Nothing
    that names one of LP's repositories may reach a log or an error.
    """
    return re.sub(
        rf"/repos/{re.escape(OWNER)}/[^/?#\s]+",
        f"/repos/{OWNER}/<repo>",
        text,
    )


def api_get(path: str, token: str | None) -> tuple[object, dict[str, str]]:
    url = path if path.startswith("http") else f"https://api.github.com{path}"
    req = urllib.request.Request(url)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("User-Agent", USER_AGENT)
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return json.loads(resp.read().decode()), headers
    except urllib.error.HTTPError as exc:
        body = exc.read().decode(errors="replace")[:300]
        raise RuntimeError(
            f"GitHub API {exc.code} for {redact_repo(url)}: {redact_repo(body)}"
        ) from exc


def next_link(headers: dict[str, str]) -> str | None:
    link = headers.get("link", "")
    for part in link.split(","):
        if 'rel="next"' in part:
            start = part.find("<") + 1
            end = part.find(">")
            if start > 0 and end > start:
                return part[start:end]
    return None


def paginate(path: str, token: str | None) -> list:
    items: list = []
    url: str | None = path if path.startswith("http") else f"https://api.github.com{path}"
    while url:
        data, headers = api_get(url, token)
        if not isinstance(data, list):
            raise RuntimeError(f"expected a list from {url}")
        items.extend(data)
        url = next_link(headers)
    return items


def list_owned_repos(token: str | None, scope: str) -> list[dict]:
    # /user/repos includes private repos when the token belongs to OWNER.
    # /users/OWNER/repos is the public fallback.
    if token and scope == "public+private":
        repos = paginate("/user/repos?per_page=100&affiliation=owner", token)
        owned = [r for r in repos if (r.get("owner") or {}).get("login") == OWNER]
        if owned:
            return owned
    return paginate(f"/users/{OWNER}/repos?per_page=100&type=owner", token)


def is_bot(login: str | None, name: str | None, email: str | None) -> bool:
    login_l = (login or "").lower()
    name_l = (name or "").lower()
    email_l = (email or "").lower()
    if login_l.endswith("[bot]") or name_l.endswith("[bot]"):
        return True
    if login_l in BOT_LOGINS:
        return True
    if email_l.endswith("@anthropic.com") or email_l.endswith("@cursor.com"):
        return True
    if email_l in {"noreply@anthropic.com", "claude@anthropic.com", "cursoragent@cursor.com"}:
        return True
    return False


def parse_commit(repo: str, raw: dict) -> dict | None:
    commit = raw.get("commit") or {}
    author_meta = commit.get("author") or {}
    date = author_meta.get("date")
    if not date:
        return None
    gh_author = raw.get("author") or {}
    login = gh_author.get("login") if isinstance(gh_author, dict) else None
    name = author_meta.get("name")
    email = author_meta.get("email")
    return {
        "repo": repo,
        "sha": raw.get("sha"),
        "login": login,
        "name": name,
        "email": email,
        "date": date,
        "bot": is_bot(login, name, email),
    }


def fetch_repo_commits(repo: str, token: str | None, since: datetime) -> list[dict]:
    since_q = urllib.parse.quote(since.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
    path = f"/repos/{OWNER}/{repo}/commits?per_page=100&since={since_q}"
    out: list[dict] = []
    try:
        raw_list = paginate(path, token)
    except RuntimeError as exc:
        # Empty repos return 409. Skip them rather than failing the badge.
        if "409" in str(exc):
            print("skip empty repo", file=sys.stderr)
            return []
        raise
    for raw in raw_list:
        parsed = parse_commit(repo, raw)
        if parsed:
            out.append(parsed)
    return out


def collect_commits(token: str | None, scope: str, since: datetime) -> tuple[list[dict], list[str]]:
    repos = list_owned_repos(token, scope)
    names: list[str] = []
    commits: list[dict] = []
    for repo in repos:
        if repo.get("fork"):
            continue
        name = repo["name"]
        names.append(name)
        print(f"fetch repo {len(names)} of {len(repos)}", file=sys.stderr)
        commits.extend(fetch_repo_commits(name, token, since))
    names.sort(key=str.lower)
    return commits, names


def load_commits_json(path: Path) -> list[dict]:
    data = json.loads(path.read_text())
    if not isinstance(data, list):
        raise RuntimeError("commits JSON must be a list")
    out = []
    for row in data:
        login = row.get("login")
        name = row.get("name")
        email = row.get("email")
        bot = row.get("bot")
        if bot is None:
            bot = is_bot(login, name, email)
        out.append(
            {
                "repo": row["repo"],
                "sha": row.get("sha"),
                "login": login,
                "name": name,
                "email": email,
                "date": row["date"],
                "bot": bool(bot),
            }
        )
    return out


def to_toronto(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(TZ)


def shannon(counts: list[int]) -> float:
    total = sum(counts)
    if total <= 0:
        return 0.0
    h = 0.0
    for count in counts:
        if count:
            p = count / total
            h -= p * math.log2(p)
    return h


def entropy_pair(moments: list[datetime]) -> dict:
    hours = [0] * 24
    weekdays = [0] * 7
    for moment in moments:
        hours[moment.hour] += 1
        weekdays[moment.weekday()] += 1
    h_hour = shannon(hours)
    h_weekday = shannon(weekdays)
    n = len(moments)
    return {
        "n": n,
        "h_hour": h_hour,
        "h_hour_pct": (100.0 * h_hour / HOUR_MAX) if n else 0.0,
        "h_weekday": h_weekday,
        "h_weekday_pct": (100.0 * h_weekday / WEEKDAY_MAX) if n else 0.0,
        "hour_bins": hours,
        "weekday_bins": weekdays,
    }


def authored(commits: list[dict]) -> list[dict]:
    return [c for c in commits if not c["bot"]]


def in_range(commits: list[dict], start: datetime, end: datetime) -> list[datetime]:
    moments = []
    for commit in commits:
        moment = to_toronto(commit["date"])
        if start <= moment < end:
            moments.append(moment)
    return moments


def week_start(moment: datetime) -> datetime:
    local = moment.astimezone(TZ)
    monday = local - timedelta(days=local.weekday())
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)


def month_start(moment: datetime) -> datetime:
    local = moment.astimezone(TZ)
    return local.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def next_month(moment: datetime) -> datetime:
    if moment.month == 12:
        return moment.replace(year=moment.year + 1, month=1)
    return moment.replace(month=moment.month + 1)


def _period_point(label_key: str, label: str, pair: dict) -> dict:
    return {
        label_key: label,
        "n": pair["n"],
        "h_hour": pair["h_hour"] if pair["n"] else None,
        "h_weekday": pair["h_weekday"] if pair["n"] else None,
        "hour_bins": pair["hour_bins"],
        "weekday_bins": pair["weekday_bins"],
    }


def weekly_hour_entropy(moments: list[datetime], end: datetime, weeks: int = 52) -> list[dict]:
    last_monday = week_start(end)
    first_monday = last_monday - timedelta(weeks=weeks - 1)
    buckets: dict[datetime, list[datetime]] = defaultdict(list)
    for moment in moments:
        start = week_start(moment)
        if first_monday <= start <= last_monday:
            buckets[start].append(moment)
    series = []
    cursor = first_monday
    while cursor <= last_monday:
        pair = entropy_pair(buckets.get(cursor, []))
        series.append(_period_point("week_start", cursor.date().isoformat(), pair))
        cursor += timedelta(weeks=1)
    return series


def monthly_hour_entropy(moments: list[datetime], start: datetime, end: datetime) -> list[dict]:
    first = month_start(start)
    last = month_start(end)
    buckets: dict[datetime, list[datetime]] = defaultdict(list)
    for moment in moments:
        buckets[month_start(moment)].append(moment)
    series = []
    cursor = first
    while cursor <= last:
        pair = entropy_pair(buckets.get(cursor, []))
        series.append(_period_point("month", cursor.strftime("%Y-%m"), pair))
        cursor = next_month(cursor)
    return series


def round_or_none(value: float | None, digits: int) -> float | None:
    if value is None:
        return None
    return round(value, digits)


def build_report(
    commits: list[dict],
    repos: list[str],
    scope: str,
    now: datetime | None = None,
) -> dict:
    now = (now or datetime.now(TZ)).astimezone(TZ)
    kept = authored(commits)
    window_end = now
    window_start = now - timedelta(days=365)
    trailing = in_range(kept, window_start, window_end + timedelta(seconds=1))
    year_start = datetime(2026, 1, 1, tzinfo=TZ)
    year_end = datetime(2027, 1, 1, tzinfo=TZ)
    year_moments = in_range(kept, year_start, year_end)
    year_repos = sorted(
        {
            c["repo"]
            for c in kept
            if year_start <= to_toronto(c["date"]) < year_end
        },
        key=str.lower,
    )
    trailing_stats = entropy_pair(trailing)
    year_stats = entropy_pair(year_moments)
    spark = weekly_hour_entropy(trailing, now, weeks=52)
    months = monthly_hour_entropy(trailing, window_start, window_end)
    # Compare the two immediately preceding calendar weeks. Skip the current
    # partial week, and do not reach back past an empty week: a gap means the
    # weekly change is undefined, not a comparison with an older active week.
    completed_points = []
    for point in spark:
        week_begin = datetime.fromisoformat(point["week_start"]).replace(tzinfo=TZ)
        if week_begin + timedelta(weeks=1) <= now:
            completed_points.append(point)
    latest = completed_points[-1]["h_hour"] if completed_points else None
    previous = completed_points[-2]["h_hour"] if len(completed_points) >= 2 else None
    delta = None if latest is None or previous is None else latest - previous
    repos_with_commits = sorted(
        {
            c["repo"]
            for c in kept
            if window_start <= to_toronto(c["date"]) <= window_end
        },
        key=str.lower,
    )
    return {
        "generated_at": now.isoformat(),
        "timezone": "America/Toronto",
        "owner": OWNER,
        "scope": scope,
        "window": {
            "kind": "trailing_365_days",
            "start": window_start.isoformat(),
            "end": window_end.isoformat(),
        },
        "repos_scanned": len(repos),
        "repos_with_commits": len(repos_with_commits),
        "n": trailing_stats["n"],
        "h_hour": trailing_stats["h_hour"],
        "h_hour_max": HOUR_MAX,
        "h_hour_pct": trailing_stats["h_hour_pct"],
        "h_weekday": trailing_stats["h_weekday"],
        "h_weekday_max": WEEKDAY_MAX,
        "h_weekday_pct": trailing_stats["h_weekday_pct"],
        "hour_bins": trailing_stats["hour_bins"],
        "weekday_bins": trailing_stats["weekday_bins"],
        "sparkline_weekly_h_hour": spark,
        "months": months,
        "delta_h_hour_week": delta,
        "validation_2026": {
            "n": year_stats["n"],
            "repo_count": len(year_repos),
            "h_hour": year_stats["h_hour"],
            "h_hour_pct": year_stats["h_hour_pct"],
            "h_weekday": year_stats["h_weekday"],
            "h_weekday_pct": year_stats["h_weekday_pct"],
        },
        "notes": {
            "higher": "commits spread across more hours or weekdays",
            "lower": "rhythm narrowed; a drop is a collapse",
            "units": "bits",
            "author_rule": "default-branch commits that are not bots",
        },
    }


def fmt_bits(value: float) -> str:
    return f"{value:.3f}"


def fmt_pct(value: float) -> str:
    return f"{value:.1f}%"


def sparkline_geometry(
    series: list[dict], x: float, y: float, w: float, h: float
) -> tuple[str, list[tuple[float, float]], float]:
    """Return an SVG path, isolated-week dots, and path length. Empty weeks stay gaps."""
    values = [p["h_hour"] for p in series]
    known = [v for v in values if v is not None]
    if not known:
        return "", [], 0.0
    lo = min(known)
    hi = max(known)
    span = max(hi - lo, 0.15)
    n = len(values)
    coords: list[tuple[float, float] | None] = []
    for i, value in enumerate(values):
        px = x + (w * i / max(n - 1, 1))
        if value is None:
            coords.append(None)
            continue
        py = y + h - ((value - lo) / span) * h
        coords.append((px, py))
    points: list[str] = []
    dots: list[tuple[float, float]] = []
    drawing = False
    length = 0.0
    prev: tuple[float, float] | None = None
    for i, coord in enumerate(coords):
        if coord is None:
            drawing = False
            prev = None
            continue
        prev_empty = i == 0 or coords[i - 1] is None
        next_empty = i == len(coords) - 1 or coords[i + 1] is None
        if prev_empty and next_empty:
            dots.append(coord)
            drawing = False
            prev = None
            continue
        cmd = "M" if not drawing else "L"
        points.append(f"{cmd}{coord[0]:.1f},{coord[1]:.1f}")
        if drawing and prev is not None:
            length += math.hypot(coord[0] - prev[0], coord[1] - prev[1])
        drawing = True
        prev = coord
    return " ".join(points), dots, length


def polar(cx: float, cy: float, radius: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg - 90.0)
    return cx + radius * math.cos(rad), cy + radius * math.sin(rad)


def wedge_path(cx: float, cy: float, r0: float, r1: float, a0: float, a1: float) -> str:
    x0, y0 = polar(cx, cy, r1, a0)
    x1, y1 = polar(cx, cy, r1, a1)
    x2, y2 = polar(cx, cy, r0, a1)
    x3, y3 = polar(cx, cy, r0, a0)
    large = 1 if (a1 - a0) > 180 else 0
    return (
        f"M{x0:.2f},{y0:.2f} A{r1:.2f},{r1:.2f} 0 {large} 1 {x1:.2f},{y1:.2f} "
        f"L{x2:.2f},{y2:.2f} A{r0:.2f},{r0:.2f} 0 {large} 0 {x3:.2f},{y3:.2f} Z"
    )


def render_clock(hour_bins: list[int], cx: float, cy: float) -> str:
    t = TOKENS
    peak = max(hour_bins) if hour_bins else 0
    peak_hour = hour_bins.index(peak) if peak else 0
    parts = [
        f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="74" fill="{t["panel"]}" stroke="{t["violet"]}" stroke-opacity="0.28"/>',
        f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="22" fill="{t["bg"]}" stroke="{t["violet"]}" stroke-opacity="0.35"/>',
    ]
    for hour, count in enumerate(hour_bins):
        a0 = hour * 15.0 - 6.6
        a1 = hour * 15.0 + 6.6
        outer = 26.0 + (42.0 * count / peak if peak else 0.0)
        klass = "wedge peak" if hour == peak_hour and peak else "wedge"
        delay = hour * 0.028
        fill = t["tangerine"] if hour == peak_hour and peak else t["violet"]
        opacity = "0.95" if hour == peak_hour and peak else "0.82"
        parts.append(
            f'<path class="{klass}" style="animation-delay:{delay:.3f}s" '
            f'd="{wedge_path(cx, cy, 24.0, outer, a0, a1)}" fill="{fill}" fill-opacity="{opacity}"/>'
        )
    for hour, label in ((0, "00"), (6, "06"), (12, "12"), (18, "18")):
        lx, ly = polar(cx, cy, 82.0, hour * 15.0)
        parts.append(
            f'<text x="{lx:.1f}" y="{ly + 3:.1f}" text-anchor="middle" fill="{t["muted"]}" '
            f'font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10">{label}</text>'
        )
    parts.append(
        f'<g class="hand"><line x1="{cx:.1f}" y1="{cy:.1f}" x2="{cx:.1f}" y2="{cy - 70:.1f}" '
        f'stroke="{t["mint"]}" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.85"/>'
        f'<circle cx="{cx:.1f}" cy="{cy - 70:.1f}" r="2.4" fill="{t["mint"]}"/></g>'
    )
    parts.append(
        f'<text x="{cx:.1f}" y="{cy + 4:.1f}" text-anchor="middle" fill="{t["fg"]}" '
        f'font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10">24h</text>'
    )
    return "\n  ".join(parts)


def render_svg(report: dict) -> str:
    t = TOKENS
    h_hour = report["h_hour"]
    h_week = report["h_weekday"]
    delta = report["delta_h_hour_week"]
    if delta is None:
        delta_label = "Δ completed week  n/a"
        delta_color = t["muted"]
    else:
        sign = "+" if delta >= 0 else "−"
        delta_label = f"Δ completed week  {sign}{abs(delta):.3f} bits"
        # A drop is the collapse the sparkline is meant to show.
        delta_color = t["mint"] if delta >= 0 else TOKENS_TANGERINE
    scope = "public and private repos" if report["scope"] == "public+private" else "public repos"
    generated = report["generated_at"][:10]
    path, dots, path_len = sparkline_geometry(report["sparkline_weekly_h_hour"], 28, 292, 470, 34)
    dash = max(path_len, 1.0)
    baseline = (
        f'<line x1="28" y1="326" x2="498" y2="326" stroke="{t["muted"]}" '
        f'stroke-opacity="0.35" stroke-width="1"/>'
    )
    spark_bits = [baseline]
    if path:
        spark_bits.append(
            f'<path class="spark" d="{path}" fill="none" stroke="{t["violet"]}" stroke-width="1.8" '
            f'stroke-linejoin="round" stroke-linecap="round" '
            f'style="stroke-dasharray:{dash:.1f};stroke-dashoffset:0"/>'
        )
    for dx, dy in dots:
        spark_bits.append(
            f'<circle cx="{dx:.1f}" cy="{dy:.1f}" r="2.2" fill="{t["violet"]}"/>'
        )
    if not path and not dots:
        spark_bits.append(
            f'<text x="28" y="312" fill="{t["muted"]}" font-size="12">not enough weekly data</text>'
        )
    spark_el = "\n  ".join(spark_bits)
    clock = render_clock(report["hour_bins"], 638.0, 146.0)
    peak = max(report["hour_bins"]) if report["hour_bins"] else 0
    peak_hour = report["hour_bins"].index(peak) if peak else 0
    # U+0394 is used for every delta mark. No emoji. No JavaScript.
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="360" viewBox="0 0 760 360" role="img" aria-labelledby="title desc">
  <title id="title">LP commit rhythm entropy</title>
  <desc id="desc">Shannon entropy of LP authored commits in America/Toronto. Hour entropy {fmt_bits(h_hour)} bits of {fmt_bits(HOUR_MAX)}. Weekday entropy {fmt_bits(h_week)} bits of {fmt_bits(WEEKDAY_MAX)}. Higher means a more even rhythm. Lower means a collapse. Peak hour {peak_hour:02d}:00 America/Toronto.</desc>
  <defs>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="{t["violet"]}"/>
      <stop offset="42%" stop-color="{t["violet"]}"/>
      <stop offset="50%" stop-color="{t["fg"]}"/>
      <stop offset="58%" stop-color="{t["violet"]}"/>
      <stop offset="100%" stop-color="{t["violet"]}"/>
      <animate attributeName="x1" values="-1;1;-1" dur="7s" repeatCount="indefinite"/>
      <animate attributeName="x2" values="0;2;0" dur="7s" repeatCount="indefinite"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="1.4" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <style>
    .wedge {{ transform-box: view-box; transform-origin: 638px 146px; }}
    .hand {{ transform-box: view-box; transform-origin: 638px 146px; }}
    @media (prefers-reduced-motion: no-preference) {{
      .wedge {{ animation: wedge-in 0.7s ease-out both; }}
      .peak {{ animation: wedge-in 0.7s ease-out both, peak-pulse 2.6s ease-in-out 0.8s infinite; }}
      .hand {{ animation: sweep 18s linear infinite; }}
      .spark {{ animation: draw 1.5s ease-out both; }}
    }}
    @media (prefers-reduced-motion: reduce) {{
      .wedge, .peak, .hand, .spark {{ animation: none !important; }}
      .headline {{ fill: {t["violet"]}; filter: none; }}
    }}
    @keyframes wedge-in {{
      from {{ transform: scale(0.55); opacity: 0.35; }}
      to {{ transform: scale(1); opacity: 1; }}
    }}
    @keyframes peak-pulse {{
      0%, 100% {{ opacity: 1; }}
      50% {{ opacity: 0.62; }}
    }}
    @keyframes sweep {{
      from {{ transform: rotate(0deg); }}
      to {{ transform: rotate(360deg); }}
    }}
    @keyframes draw {{
      from {{ stroke-dashoffset: {dash:.1f}; }}
      to {{ stroke-dashoffset: 0; }}
    }}
  </style>
  <rect width="760" height="360" fill="{t["bg"]}"/>
  <rect x="0.5" y="0.5" width="759" height="359" fill="none" stroke="{t["violet"]}" stroke-opacity="0.35"/>
  <text x="28" y="36" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="1.6">COMMIT RHYTHM  ·  SHANNON ENTROPY</text>
  <text x="732" y="36" text-anchor="end" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">LP  ·  America/Toronto</text>
  <text x="28" y="62" fill="{t["fg"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13">H = −Σ pᵢ log₂ pᵢ   over authored commits, bots excluded</text>

  <text x="28" y="100" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="1.2">HOUR OF DAY</text>
  <text class="headline" x="28" y="132" fill="url(#sheen)" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="28" font-weight="700" filter="url(#glow)">{fmt_bits(h_hour)}</text>
  <text x="118" y="132" fill="{t["fg"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14">bits</text>
  <text x="168" y="132" fill="{t["magnesium"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14">{fmt_pct(report["h_hour_pct"])} of {fmt_bits(HOUR_MAX)}</text>
  <text x="28" y="154" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">24 hourly bins  ·  max log₂(24)</text>

  <text x="28" y="188" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="1.2">WEEKDAY</text>
  <text x="28" y="220" fill="{t["violet"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="28" font-weight="700">{fmt_bits(h_week)}</text>
  <text x="118" y="220" fill="{t["fg"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14">bits</text>
  <text x="168" y="220" fill="{t["magnesium"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14">{fmt_pct(report["h_weekday_pct"])} of {fmt_bits(WEEKDAY_MAX)}</text>
  <text x="28" y="242" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">7 weekday bins  ·  max log₂(7)  ·  peak {peak_hour:02d}:00</text>

  {clock}

  <text x="28" y="262" fill="{t["fg"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12">Higher H: hours or days used more evenly.  Lower H: rhythm narrowed.</text>
  <text x="28" y="276" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">A drop in the weekly hour-entropy line is a collapse, as in a sprint.</text>

  <text x="28" y="288" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10">WEEKLY H_hour  ·  LAST 12 MONTHS</text>
  {spark_el}
  <text x="732" y="308" text-anchor="end" fill="{delta_color}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">{delta_label}</text>
  <text x="732" y="324" text-anchor="end" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10">gap = no commits · dot = one week</text>

  <text x="28" y="346" fill="{t["muted"]}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">{report["n"]} commits  ·  {report["repos_with_commits"]} repos  ·  {scope}  ·  trailing 12 months  ·  {generated}</text>
</svg>
'''


def json_ready(report: dict) -> dict:
    def period_ready(point: dict, label_key: str) -> dict:
        return {
            label_key: point[label_key],
            "n": point["n"],
            "h_hour": round_or_none(point["h_hour"], 4),
            "h_weekday": round_or_none(point["h_weekday"], 4),
            "hour_bins": point["hour_bins"],
            "weekday_bins": point["weekday_bins"],
        }

    spark = [period_ready(point, "week_start") for point in report["sparkline_weekly_h_hour"]]
    months = [period_ready(point, "month") for point in report["months"]]
    year = report["validation_2026"]
    return {
        "generated_at": report["generated_at"],
        "timezone": report["timezone"],
        "owner": report["owner"],
        "scope": report["scope"],
        "window": report["window"],
        "repos_scanned": report["repos_scanned"],
        "repos_with_commits": report["repos_with_commits"],
        "n": report["n"],
        "h_hour": round(report["h_hour"], 4),
        "h_hour_max": round(report["h_hour_max"], 4),
        "h_hour_pct": round(report["h_hour_pct"], 2),
        "h_weekday": round(report["h_weekday"], 4),
        "h_weekday_max": round(report["h_weekday_max"], 4),
        "h_weekday_pct": round(report["h_weekday_pct"], 2),
        "hour_bins": report["hour_bins"],
        "weekday_bins": report["weekday_bins"],
        "sparkline_weekly_h_hour": spark,
        "sparkline": spark,
        "weeks": spark,
        "months": months,
        "delta_h_hour_week": round_or_none(report["delta_h_hour_week"], 4),
        "validation_2026": {
            "n": year["n"],
            "repo_count": year["repo_count"],
            "h_hour": round(year["h_hour"], 4),
            "h_hour_pct": round(year["h_hour_pct"], 2),
            "h_weekday": round(year["h_weekday"], 4),
            "h_weekday_pct": round(year["h_weekday_pct"], 2),
        },
        "notes": report["notes"],
    }


def write_outputs(report: dict, svg_path: Path, json_path: Path) -> None:
    svg_path.write_text(render_svg(report), encoding="utf-8")
    json_path.write_text(json.dumps(json_ready(report), indent=2) + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--commits-json", type=Path, help="Use a local commit list instead of the API")
    parser.add_argument("--repos-json", type=Path, help="Optional repo list used only for the scanned-repo count")
    parser.add_argument("--scope", default=None, help="Override scope label written to the JSON")
    parser.add_argument("--svg", type=Path, default=SVG_PATH)
    parser.add_argument("--json", type=Path, default=JSON_PATH)
    parser.add_argument("--now", default=None, help="ISO timestamp used as the window end")
    args = parser.parse_args(argv)

    now = datetime.fromisoformat(args.now).astimezone(TZ) if args.now else datetime.now(TZ)
    token, scope = github_token()
    if args.scope:
        scope = args.scope

    if args.commits_json:
        commits = load_commits_json(args.commits_json)
        repos = sorted({c["repo"] for c in commits}, key=str.lower)
        if args.repos_json:
            listed = json.loads(args.repos_json.read_text())
            if not isinstance(listed, list):
                raise RuntimeError("repos JSON must be a list")
            repos = [str(name) for name in listed]
    else:
        # Fetch a little more than a year so the 2026 validation window is complete
        # even when the badge is generated in early January.
        since = datetime(2025, 12, 1, tzinfo=timezone.utc)
        commits, repos = collect_commits(token, scope, since)

    report = build_report(commits, repos, scope, now=now)
    write_outputs(report, args.svg, args.json)
    year = report["validation_2026"]
    print(
        f"wrote {args.svg} and {args.json}: "
        f"n={report['n']} H_hour={report['h_hour']:.3f} H_weekday={report['h_weekday']:.3f} "
        f"2026 n={year['n']} H_hour={year['h_hour']:.3f} H_weekday={year['h_weekday']:.3f} "
        f"scope={scope}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
