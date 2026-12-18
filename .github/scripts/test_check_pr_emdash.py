#!/usr/bin/env python3
"""Unit tests for the committed-content em dash guard.

Run with `make test-scripts` (CI runs it too).
"""

import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import check_pr_emdash as check

NAMED_ENTITY = "&" + "mdash;"
DECIMAL_ENTITY = "&" + "#8212;"
HEX_ENTITY = "&" + "#x2014;"


def diff_for(path: str, *lines: str) -> str:
    return "\n".join(
        [
            f"diff --git a/{path} b/{path}",
            f"--- a/{path}",
            f"+++ b/{path}",
            f"@@ -1,0 +1,{len(lines)} @@",
            *(f"+{line}" for line in lines),
            "",
        ]
    )


class ContainsEmDash(unittest.TestCase):
    def test_real_em_dash_is_flagged(self):
        self.assertTrue(check.contains_em_dash("Wait\u2014what?"))

    def test_named_and_numeric_entities_are_flagged(self):
        self.assertTrue(check.contains_em_dash(f"Wait{NAMED_ENTITY}what?"))
        self.assertTrue(check.contains_em_dash(f"Wait{DECIMAL_ENTITY}what?"))
        self.assertTrue(check.contains_em_dash(f"Wait{HEX_ENTITY}what?"))
        self.assertTrue(check.contains_em_dash(f"Wait{NAMED_ENTITY.upper()}what?"))
        self.assertTrue(check.contains_em_dash(f"Wait{HEX_ENTITY.replace('x', 'X')}what?"))

    def test_hyphen_and_double_hyphen_flags_pass(self):
        self.assertFalse(check.contains_em_dash("Wait - what?"))
        self.assertFalse(check.contains_em_dash("blowhorn setup --yes"))
        self.assertFalse(check.contains_em_dash("<!-- comment -->"))

    def test_en_dash_and_empty_pass(self):
        self.assertFalse(check.contains_em_dash("2019\u20132020"))
        self.assertFalse(check.contains_em_dash(""))
        self.assertFalse(check.contains_em_dash(None))

    def test_literal_escape_is_not_the_character(self):
        self.assertFalse(check.contains_em_dash(r"use \u2014 in a string"))


class CheckDiff(unittest.TestCase):
    def test_added_committed_content_fails_with_location(self):
        failures = check.check_diff(diff_for("content/page.md", "Clean", "Wait\u2014what?"))
        self.assertEqual(len(failures), 1)
        self.assertTrue(failures[0].startswith("content/page.md:2: "))
        self.assertIn("Committed content", failures[0])
        self.assertIn("hyphen", failures[0])
        self.assertNotIn("\u2014", failures[0])

    def test_added_entity_fails(self):
        failures = check.check_diff(diff_for("content/page.md", f"Wait{NAMED_ENTITY}what?"))
        self.assertEqual(len(failures), 1)

    def test_removed_and_context_content_pass(self):
        diff = "\n".join(
            [
                "diff --git a/content/page.md b/content/page.md",
                "--- a/content/page.md",
                "+++ b/content/page.md",
                "@@ -1,2 +1,2 @@",
                " Context\u2014already committed",
                "-Removed\u2014content",
                "+Clean replacement",
                "",
            ]
        )
        self.assertEqual(check.check_diff(diff), [])

    def test_clean_added_content_passes(self):
        diff = diff_for("content/page.md", "Use a hyphen - like this.", "blowhorn setup --yes")
        self.assertEqual(check.check_diff(diff), [])

    def test_binary_diff_has_no_added_text_lines(self):
        diff = "\n".join(
            [
                "diff --git a/static/image.png b/static/image.png",
                "Binary files a/static/image.png and b/static/image.png differ",
                "",
            ]
        )
        self.assertEqual(check.check_diff(diff), [])


class Main(unittest.TestCase):
    def git(self, repo: Path, *args: str) -> str:
        return subprocess.check_output(
            ["git", "-C", str(repo), *args], text=True
        ).strip()

    def make_repo(self, tmp: str, committed_line: str) -> tuple[Path, str, str]:
        repo = Path(tmp)
        self.git(repo, "init", "-q")
        self.git(repo, "config", "user.name", "Test User")
        self.git(repo, "config", "user.email", "test@example.com")
        page = repo / "page.md"
        page.write_text("Clean base\n", encoding="utf-8")
        self.git(repo, "add", "page.md")
        self.git(repo, "commit", "-qm", "base")
        base_sha = self.git(repo, "rev-parse", "HEAD")
        page.write_text(f"Clean base\n{committed_line}\n", encoding="utf-8")
        self.git(repo, "add", "page.md")
        self.git(repo, "commit", "-qm", "change")
        head_sha = self.git(repo, "rev-parse", "HEAD")
        return repo, base_sha, head_sha

    def test_event_title_and_body_are_ignored(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo, base_sha, head_sha = self.make_repo(tmp, "Clean committed content")
            event = Path(tmp) / "event.json"
            event.write_text(
                json.dumps(
                    {
                        "pull_request": {
                            "title": "Wait\u2014what?",
                            "body": f"Body with {NAMED_ENTITY} in it.",
                            "base": {"sha": base_sha},
                            "head": {"sha": head_sha},
                        }
                    }
                ),
                encoding="utf-8",
            )
            env = {"GITHUB_EVENT_PATH": str(event), "GITHUB_WORKSPACE": str(repo)}
            with mock.patch.dict(os.environ, env, clear=False):
                for key in ("PR_BASE_SHA", "PR_HEAD_SHA"):
                    os.environ.pop(key, None)
                self.assertEqual(check.main([]), 0)

    def test_committed_em_dash_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo, base_sha, head_sha = self.make_repo(tmp, "Wait\u2014what?")
            self.assertEqual(
                check.main(
                    [
                        "--repo",
                        str(repo),
                        "--base-sha",
                        base_sha,
                        "--head-sha",
                        head_sha,
                    ]
                ),
                1,
            )

    def test_diff_file_passes_clean_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            diff_file = Path(tmp) / "change.diff"
            diff_file.write_text(
                diff_for("content/page.md", "Clean committed content"),
                encoding="utf-8",
            )
            self.assertEqual(check.main(["--diff-file", str(diff_file)]), 0)


if __name__ == "__main__":
    unittest.main()
