#!/usr/bin/env python3
"""Tests for scripts/update_flexaidds_stats.py — surgical marker patching."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))

import update_flexaidds_stats as stats  # noqa: E402
import verify_live_flexaidds_stats as verify  # noqa: E402


SAMPLE = (
    '<span id="stat-commits" hidden>2000</span>\n'
    '<span id="stat-langs" hidden>14</span>\n'
    '<span id="stat-stars" hidden>9</span>\n'
    '<span id="last-updated" hidden>2026-07-25</span>\n'
    '<span id="latest-release" hidden>v2.0.0</span>\n'
)


class TestPatchMarkers(unittest.TestCase):
    def test_replaces_markers(self) -> None:
        out = stats.patch_html_markers(
            SAMPLE,
            2553,
            15,
            stars=11,
            release="v2.2.0",
            last_updated="2026-09-08",
        )
        self.assertIn(">2553<", out)
        self.assertIn(">15<", out)
        self.assertIn(">11<", out)
        self.assertIn(">2026-09-08<", out)
        self.assertIn(">v2.2.0<", out)

    def test_apply_snapshot_does_not_touch_other_routes(self) -> None:
        snapshot = {
            "commits": 2553,
            "languageCount": 15,
            "lastUpdated": "2026-09-08",
            "stars": 11,
            "latestRelease": "v2.2.0",
            "languages": [
                {"id": "cpp", "name": "C++", "percent": 50.7, "color": "#f34b7d"},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "FlexAIDdS").mkdir()
            (root / "flexaid-ds").mkdir()
            (root / "assets").mkdir()
            (root / "rive").mkdir()
            (root / "FlexAIDdS" / "index.html").write_text(SAMPLE, encoding="utf-8")
            (root / "flexaid-ds" / "index.html").write_text(SAMPLE, encoding="utf-8")
            (root / "rive" / "keep-me.txt").write_text("atlas\n", encoding="utf-8")
            changed = stats.apply_snapshot(str(root), snapshot)
            self.assertTrue((root / "rive" / "keep-me.txt").is_file())
            self.assertEqual(
                (root / "rive" / "keep-me.txt").read_text(encoding="utf-8"),
                "atlas\n",
            )
            self.assertTrue(any(path.endswith("FlexAIDdS/index.html") for path in changed))
            payload = json.loads((root / "assets" / "repo-stats.json").read_text(encoding="utf-8"))
            self.assertEqual(payload["commits"], 2553)
            self.assertEqual(payload["stars"], 11)
            self.assertEqual(payload["latestRelease"], "v2.2.0")


class TestParseMarkers(unittest.TestCase):
    def test_parse_html_markers(self) -> None:
        found = stats.parse_html_markers(SAMPLE)
        self.assertEqual(found["stat-commits"], "2000")
        self.assertEqual(found["latest-release"], "v2.0.0")

    def test_core_fields(self) -> None:
        fields = stats.core_fields(
            {
                "commits": 2553,
                "languageCount": 15,
                "stars": 11,
                "latestRelease": "v2.2.0",
                "lastUpdated": "2026-09-08",
            }
        )
        self.assertEqual(
            fields,
            {
                "stat-commits": "2553",
                "stat-langs": "15",
                "stat-stars": "11",
                "latest-release": "v2.2.0",
            },
        )


class TestFailsLoudOnZero(unittest.TestCase):
    """A patcher that patches nothing must not pass."""

    SNAP = {"commits": 2553, "languageCount": 15, "lastUpdated": "2026-09-08",
            "stars": 11, "latestRelease": "v2.2.0", "languages": []}

    def _tree(self, root: Path, html: str) -> None:
        for d in ("FlexAIDdS", "flexaid-ds", "assets"):
            (root / d).mkdir()
        (root / "FlexAIDdS" / "index.html").write_text(html, encoding="utf-8")
        (root / "flexaid-ds" / "index.html").write_text(html, encoding="utf-8")

    def test_missing_marker_raises_and_names_it(self) -> None:
        broken = SAMPLE.replace('id="stat-commits"', 'id="stat-commit-count"')
        with self.assertRaisesRegex(stats.MarkerError, "stat-commits"):
            stats.patch_html_markers(broken, 1, 1, last_updated="2026-09-08")

    def test_page_with_no_markers_raises(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._tree(root, "<html><body>rewritten template</body></html>")
            with self.assertRaisesRegex(stats.MarkerError, "FlexAIDdS/index.html"):
                stats.apply_snapshot(str(root), self.SNAP)

    def test_missing_target_raises(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._tree(root, SAMPLE)
            (root / "flexaid-ds" / "index.html").unlink()
            with self.assertRaises(FileNotFoundError):
                stats.apply_snapshot(str(root), self.SNAP)

    def test_second_run_is_a_no_op(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._tree(root, SAMPLE)
            first = stats.apply_snapshot(str(root), self.SNAP)
            before = {p: p.read_bytes() for p in root.rglob("*") if p.is_file()}
            second = stats.apply_snapshot(str(root), self.SNAP)
            after = {p: p.read_bytes() for p in root.rglob("*") if p.is_file()}
            self.assertEqual(len(first), 3)
            self.assertEqual(second, [])
            self.assertEqual(before, after)
            html = (root / "FlexAIDdS" / "index.html").read_text(encoding="utf-8")
            self.assertEqual(html.count(">2553<"), 1)

    def test_a_new_day_with_the_same_numbers_is_a_no_op(self) -> None:
        """The date says when the numbers changed. A date that moves by itself
        gives the bot a commit to land every day with nothing in it."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._tree(root, SAMPLE)
            stats.apply_snapshot(str(root), self.SNAP)
            again = stats.apply_snapshot(str(root), {**self.SNAP, "lastUpdated": "2026-09-09"})
            self.assertEqual(again, [])

    def test_new_numbers_move_the_date(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._tree(root, SAMPLE)
            stats.apply_snapshot(str(root), self.SNAP)
            moved = {**self.SNAP, "lastUpdated": "2026-09-09", "commits": 2554}
            self.assertEqual(len(stats.apply_snapshot(str(root), moved)), 3)
            payload = json.loads((root / "assets" / "repo-stats.json").read_text(encoding="utf-8"))
            self.assertEqual((payload["commits"], payload["lastUpdated"]), (2554, "2026-09-09"))
            html = (root / "flexaid-ds" / "index.html").read_text(encoding="utf-8")
            self.assertIn(">2026-09-09<", html)

    def test_a_page_left_behind_is_still_patched(self) -> None:
        """Same numbers in the JSON must not hide a page that missed them."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._tree(root, SAMPLE)
            stats.apply_snapshot(str(root), self.SNAP)
            (root / "flexaid-ds" / "index.html").write_text(SAMPLE, encoding="utf-8")
            again = stats.apply_snapshot(str(root), {**self.SNAP, "lastUpdated": "2026-09-09"})
            self.assertEqual([Path(p).parent.name for p in again], ["flexaid-ds"])



class TestLiveVerify(unittest.TestCase):
    """The live check must cover the file the visible page reads."""

    PAGE = Path(__file__).resolve().parent.parent / "flexaid-ds" / "sections.jsx"
    FIRST = "/FlexAIDdS/assets/repo-stats.json"
    EXPECTED = {"stat-commits": "2750", "stat-langs": "18", "stat-stars": "11", "latest-release": "v2.2.0"}

    def run_check(self, stale: str = "") -> list[str]:
        def fake(url: str, timeout: int = 30) -> str:
            commits = 2749 if stale and url.endswith(stale) else 2750
            if url.endswith(".json"):
                return json.dumps(
                    {"commits": commits, "languageCount": 18, "stars": 11, "latestRelease": "v2.2.0"}
                )
            return stats.patch_html_markers(SAMPLE, commits, 18, stars=11, release="v2.2.0")

        with mock.patch.object(verify, "fetch_text", fake):
            return verify.check_once(self.EXPECTED)

    def test_all_current_passes(self) -> None:
        self.assertEqual(self.run_check(), [])

    def test_each_stale_surface_fails(self) -> None:
        for surface in ("com" + self.FIRST, "com/assets/repo-stats.json", "com/flexaid-ds/", "com/FlexAIDdS/"):
            with self.subTest(surface=surface):
                self.assertTrue(any("2749" in e for e in self.run_check(stale=surface)))

    def test_page_reads_the_merge_fresh_file_first(self) -> None:
        source = self.PAGE.read_text(encoding="utf-8")
        first, fallback = source.index(f'read("{self.FIRST}")'), source.index('read("../assets/repo-stats.json")')
        self.assertLess(first, fallback)
        self.assertIn("https://thebonhomme.com" + self.FIRST, verify.LIVE_JSON)


if __name__ == "__main__":
    unittest.main()
