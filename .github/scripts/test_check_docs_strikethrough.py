#!/usr/bin/env python3
"""Unit tests for the docs strikethrough check (issue #1146).

Run with `make test-scripts` (CI runs it too).
"""

import tempfile
import unittest
from pathlib import Path

import check_docs_strikethrough as check


class Findings(unittest.TestCase):
    def test_plain_page_passes(self):
        html = "<main><p>~/Library/Application Support/Blowhorn</p></main>"
        self.assertEqual(check.findings_for_html(html, "ok.html"), [])

    def test_del_tag_fails(self):
        html = (
            "<main><p>~/Library/Application Support/Google/Chrome "
            "<del>/.config/google-chrome/NativeMessagingHosts on Linux)</del></p></main>"
        )
        findings = check.findings_for_html(html, "chrome.html")
        self.assertEqual(len(findings), 1)
        self.assertIn("chrome.html", findings[0])
        self.assertNotIn("\u2014", findings[0])

    def test_del_with_attributes_fails(self):
        html = '<main><del class="x">gone</del></main>'
        findings = check.findings_for_html(html, "attr.html")
        self.assertEqual(len(findings), 1)

    def test_uppercase_del_fails(self):
        html = "<main><DEL>gone</DEL></main>"
        findings = check.findings_for_html(html, "upper.html")
        self.assertEqual(len(findings), 1)

    def test_del_in_comment_passes(self):
        html = "<main><!-- <del>example</del> --><p>~/Library</p></main>"
        findings = check.findings_for_html(html, "comment.html")
        self.assertEqual(findings, [])

    def test_del_in_script_passes(self):
        html = '<main><script type="application/json">{"x": "<del>"}</script></main>'
        findings = check.findings_for_html(html, "script.html")
        self.assertEqual(findings, [])


class BuildDir(unittest.TestCase):
    def test_finds_only_docs_pages(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            docs = root / "docs" / "reference"
            docs.mkdir(parents=True)
            (docs / "chrome.html").write_text("<main><del>x</del></main>", encoding="utf-8")
            (root / "index.html").write_text("<main><del>home</del></main>", encoding="utf-8")
            findings = check.check_build(root)
            self.assertEqual(len(findings), 1)
            self.assertIn("docs/reference/chrome.html", findings[0])

    def test_clean_docs_pass(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            docs = root / "docs"
            docs.mkdir(parents=True)
            (docs / "index.html").write_text("<main><p>ok</p></main>", encoding="utf-8")
            self.assertEqual(check.check_build(root), [])

    def test_missing_docs_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(len(check.check_build(Path(tmp))), 1)

    def test_missing_root_fails(self):
        self.assertEqual(len(check.check_build(Path("no-such-dir-1146"))), 1)


if __name__ == "__main__":
    unittest.main()
