#!/usr/bin/env python3
"""Tests for scripts/entropy_badge.py."""

from __future__ import annotations

import contextlib
import io
import json
import math
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import entropy_badge as badge  # noqa: E402

TZ = ZoneInfo("America/Toronto")


class TestEntropyMath(unittest.TestCase):
    def test_uniform_hours_hit_the_maximum(self) -> None:
        moments = [datetime(2026, 6, 1, hour, 0, tzinfo=TZ) for hour in range(24)]
        stats = badge.entropy_pair(moments)
        self.assertAlmostEqual(stats["h_hour"], math.log2(24), places=9)
        self.assertAlmostEqual(stats["h_hour_pct"], 100.0, places=6)

    def test_single_hour_is_zero(self) -> None:
        moments = [datetime(2026, 6, 1, 15, i, tzinfo=TZ) for i in range(10)]
        stats = badge.entropy_pair(moments)
        self.assertEqual(stats["h_hour"], 0.0)
        self.assertEqual(stats["h_weekday"], 0.0)

    def test_bots_are_excluded(self) -> None:
        self.assertTrue(badge.is_bot("dependabot[bot]", "dependabot[bot]", "49699333+dependabot[bot]@users.noreply.github.com"))
        self.assertTrue(badge.is_bot("claude", "Claude", "noreply@anthropic.com"))
        self.assertTrue(badge.is_bot("github-actions[bot]", "github-actions[bot]", "github-actions[bot]@users.noreply.github.com"))
        self.assertFalse(badge.is_bot("LeBonhommePharma", "LP++", "2154608+lmorency@users.noreply.github.com"))
        self.assertFalse(badge.is_bot("BonhommePharma", "LP", "lp@thebonhomme.com"))
        self.assertFalse(badge.is_bot(None, "LP++", "lp.more@users.noreply.github.com"))


class TestBadgeRender(unittest.TestCase):
    def _commits(self) -> list[dict]:
        rows = []
        for day in range(1, 29):
            for hour in (9, 14, 21):
                rows.append(
                    {
                        "repo": "SampleRepo",
                        "sha": f"{day:02d}{hour:02d}",
                        "login": "LeBonhommePharma",
                        "name": "LP",
                        "email": "lp@thebonhomme.com",
                        "date": datetime(2026, 3, day, hour, 0, tzinfo=TZ).isoformat(),
                        "bot": False,
                    }
                )
        rows.append(
            {
                "repo": "SampleRepo",
                "sha": "bot",
                "login": "dependabot[bot]",
                "name": "dependabot[bot]",
                "email": "49699333+dependabot[bot]@users.noreply.github.com",
                "date": datetime(2026, 3, 2, 4, 0, tzinfo=TZ).isoformat(),
                "bot": True,
            }
        )
        return rows

    def test_report_and_svg_explain_the_measure(self) -> None:
        now = datetime(2026, 4, 1, 12, 0, tzinfo=TZ)
        report = badge.build_report(self._commits(), ["SampleRepo"], "public", now=now)
        self.assertEqual(report["n"], 28 * 3)
        self.assertEqual(report["repos_with_commits"], 1)
        # 1 Apr 2026 is a Wednesday, so the delta uses the last two finished weeks.
        self.assertIsNotNone(report["delta_h_hour_week"])
        svg = badge.render_svg(report)
        self.assertIn("Shannon entropy", svg)
        self.assertIn("bits", svg)
        self.assertIn("Higher H", svg)
        self.assertIn("Lower H", svg)
        self.assertIn("collapse", svg)
        self.assertIn("Δ completed week", svg)
        self.assertIn("gap = no commits", svg)
        self.assertIn("dot = one week", svg)
        self.assertIn("prefers-reduced-motion", svg)
        self.assertIn('.headline { fill: #8B5CF6; filter: none; }', svg)
        self.assertIn("@keyframes wedge-in", svg)
        self.assertIn("@keyframes sweep", svg)
        self.assertIn("@keyframes draw", svg)
        self.assertNotIn("<script", svg)
        self.assertNotIn("Najmanovich", svg)
        self.assertNotIn("NRGlab", svg)
        self.assertNotIn("chunk", svg.lower())
        self.assertNotRegex(svg, r"[\U0001F300-\U0001FAFF]")
        self.assertIn(badge.TOKENS["bg"], svg)
        self.assertIn(badge.TOKENS["violet"], svg)
        self.assertTrue(any(point["month"] == "2026-03" and point["n"] for point in report["months"]))
        self.assertEqual(len(report["sparkline_weekly_h_hour"][0]["hour_bins"]), 24)

    def test_delta_ignores_the_partial_current_week(self) -> None:
        rows = []
        # Two finished weeks with different hour spreads, then a Monday stub.
        for hour in range(8):
            rows.append(
                {
                    "repo": "SampleRepo",
                    "login": "LeBonhommePharma",
                    "name": "LP",
                    "email": "lp@thebonhomme.com",
                    "date": datetime(2026, 3, 16, hour, 0, tzinfo=TZ).isoformat(),
                    "bot": False,
                }
            )
        for hour in (10, 11):
            rows.append(
                {
                    "repo": "SampleRepo",
                    "login": "LeBonhommePharma",
                    "name": "LP",
                    "email": "lp@thebonhomme.com",
                    "date": datetime(2026, 3, 23, hour, 0, tzinfo=TZ).isoformat(),
                    "bot": False,
                }
            )
        rows.append(
            {
                "repo": "SampleRepo",
                "login": "LeBonhommePharma",
                "name": "LP",
                "email": "lp@thebonhomme.com",
                "date": datetime(2026, 3, 30, 9, 0, tzinfo=TZ).isoformat(),
                "bot": False,
            }
        )
        now = datetime(2026, 3, 30, 12, 0, tzinfo=TZ)  # Monday of the stub week
        report = badge.build_report(rows, ["SampleRepo"], "public", now=now)
        # Finished weeks: 16 Mar (8 hours) vs 23 Mar (2 hours). Stub Monday is ignored.
        self.assertAlmostEqual(report["delta_h_hour_week"], 1.0 - 3.0, places=6)

    def test_delta_is_undefined_when_a_completed_week_is_empty(self) -> None:
        rows = []
        for hour in range(4):
            rows.append(
                {
                    "repo": "SampleRepo",
                    "login": "LeBonhommePharma",
                    "name": "LP",
                    "email": "lp@thebonhomme.com",
                    "date": datetime(2026, 12, 7, hour, 0, tzinfo=TZ).isoformat(),
                    "bot": False,
                }
            )
        for hour in (10, 11):
            rows.append(
                {
                    "repo": "SampleRepo",
                    "login": "LeBonhommePharma",
                    "name": "LP",
                    "email": "lp@thebonhomme.com",
                    "date": datetime(2026, 12, 14, hour, 0, tzinfo=TZ).isoformat(),
                    "bot": False,
                }
            )
        # 4 Jan 2027 is a Monday. The two completed weeks before it are empty.
        now = datetime(2027, 1, 4, 12, 0, tzinfo=TZ)
        report = badge.build_report(rows, ["SampleRepo"], "public", now=now)
        self.assertIsNone(report["delta_h_hour_week"])
        self.assertIn("Δ completed week  n/a", badge.render_svg(report))

    def test_repo_count_uses_the_trailing_window(self) -> None:
        rows = self._commits()
        rows.append(
            {
                "repo": "OldRepo",
                "login": "LeBonhommePharma",
                "name": "LP",
                "email": "lp@thebonhomme.com",
                "date": datetime(2025, 3, 1, 12, 0, tzinfo=TZ).isoformat(),
                "bot": False,
            }
        )
        now = datetime(2026, 4, 1, 12, 0, tzinfo=TZ)
        report = badge.build_report(rows, ["SampleRepo", "OldRepo"], "public", now=now)
        self.assertEqual(report["repos_with_commits"], 1)

    def test_cli_writes_svg_and_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            commits_path = tmp_path / "commits.json"
            svg_path = tmp_path / "entropy.svg"
            json_path = tmp_path / "entropy.json"
            commits_path.write_text(__import__("json").dumps(self._commits()))
            rc = badge.main(
                [
                    "--commits-json",
                    str(commits_path),
                    "--scope",
                    "public",
                    "--svg",
                    str(svg_path),
                    "--json",
                    str(json_path),
                    "--now",
                    "2026-04-01T12:00:00-04:00",
                ]
            )
            self.assertEqual(rc, 0)
            self.assertTrue(svg_path.read_text().startswith("<?xml"))
            payload = __import__("json").loads(json_path.read_text())
            self.assertEqual(payload["n"], 84)
            self.assertEqual(payload["scope"], "public")
            self.assertEqual(len(payload["weeks"][0]["hour_bins"]), 24)
            self.assertEqual(len(payload["months"][0]["hour_bins"]), 24)
            self.assertTrue(payload["months"])


class TestRepositoryNamesStayPrivate(unittest.TestCase):
    """This repository is public. No repository name may reach an output or a log."""

    SENTINEL = "zzz-sentinel-private-repo"

    def _commits(self) -> list[dict]:
        return [
            {
                "repo": self.SENTINEL,
                "sha": f"s{day}",
                "login": "LeBonhommePharma",
                "name": "LP",
                "email": "lp@thebonhomme.com",
                "date": datetime(2026, 3, day, 9, 0, tzinfo=TZ).isoformat(),
                "bot": False,
            }
            for day in range(1, 15)
        ]

    def _report(self) -> dict:
        now = datetime(2026, 4, 1, 12, 0, tzinfo=TZ)
        return badge.build_report(self._commits(), [self.SENTINEL], "public+private", now=now)

    def test_no_repository_name_reaches_the_json(self) -> None:
        ready = badge.json_ready(self._report())
        payload = json.dumps(ready)
        self.assertNotIn(self.SENTINEL, payload)
        self.assertEqual(len(ready["weeks"][0]["hour_bins"]), 24)
        self.assertTrue(ready["months"])

    def test_no_repository_name_reaches_the_svg(self) -> None:
        self.assertNotIn(self.SENTINEL, badge.render_svg(self._report()))

    def test_counts_replace_the_name_lists(self) -> None:
        report = self._report()
        self.assertEqual(report["repos_scanned"], 1)
        self.assertEqual(report["repos_with_commits"], 1)
        self.assertEqual(report["validation_2026"]["repo_count"], 1)
        self.assertNotIn("repos", report["validation_2026"])
        self.assertIn("1 repos", badge.render_svg(report))

    def test_api_errors_do_not_name_the_repository(self) -> None:
        url = f"https://api.github.com/repos/{badge.OWNER}/{self.SENTINEL}/commits?per_page=100"
        self.assertNotIn(self.SENTINEL, badge.redact_repo(url))
        self.assertIn("<repo>", badge.redact_repo(url))

    def test_api_get_redacts_the_repository_in_its_error(self) -> None:
        import urllib.error

        def boom(req, timeout=0):  # noqa: ANN001, ANN202
            raise urllib.error.HTTPError(
                req.full_url, 404, "Not Found", {}, io.BytesIO(b'{"message":"Not Found"}')
            )

        original = badge.urllib.request.urlopen
        badge.urllib.request.urlopen = boom
        try:
            with self.assertRaises(RuntimeError) as caught:
                badge.api_get(f"/repos/{badge.OWNER}/{self.SENTINEL}/commits", None)
        finally:
            badge.urllib.request.urlopen = original
        self.assertNotIn(self.SENTINEL, str(caught.exception))
        self.assertIn("<repo>", str(caught.exception))

    def test_the_empty_repo_line_does_not_name_it(self) -> None:
        def conflict(path: str, token: str | None) -> list:
            raise RuntimeError(f"GitHub API 409 for /repos/{badge.OWNER}/<repo>: empty")

        original = badge.paginate
        badge.paginate = conflict
        try:
            buffer = io.StringIO()
            with contextlib.redirect_stderr(buffer):
                rows = badge.fetch_repo_commits(
                    self.SENTINEL, None, datetime(2026, 1, 1, tzinfo=TZ)
                )
        finally:
            badge.paginate = original
        self.assertEqual(rows, [])
        self.assertNotIn(self.SENTINEL, buffer.getvalue())


if __name__ == "__main__":
    unittest.main()
