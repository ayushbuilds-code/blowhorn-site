#!/usr/bin/env python3
"""Tests for check-site-links.py: run it on small built sites and read its verdict.

Run with `make test-scripts` (CI runs it too).
"""

import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("check-site-links.py")


def load_script():
    spec = importlib.util.spec_from_file_location("check_site_links", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def page(body="", head=""):
    return f"<!DOCTYPE html><html lang=\"en\"><head><title>t</title>{head}</head><body>{body}</body></html>"


class CheckSiteLinksTest(unittest.TestCase):
    def run_check(self, files):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "public"
            for name, text in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
            result = subprocess.run(
                [sys.executable, str(SCRIPT), str(root)], capture_output=True, text=True, check=False
            )
        return result.returncode, result.stderr

    def assert_passes(self, files):
        code, err = self.run_check(files)
        self.assertEqual(code, 0, err)

    def assert_fails_naming(self, files, *needles):
        code, err = self.run_check(files)
        self.assertEqual(code, 1, err)
        for needle in needles:
            self.assertIn(needle, err)

    # Behavior the script already had.

    def test_existing_local_references_pass(self):
        self.assert_passes({
            "index.html": page('<a href="/docs/">Docs</a><img src="img/a.png" alt="">', '<link rel="stylesheet" href="/css/site.css">'),
            "docs/index.html": page(),
            "img/a.png": "x",
            "css/site.css": "body{background:url(../img/a.png)}",
        })

    def test_missing_href_fails_and_names_it(self):
        self.assert_fails_naming({"index.html": page('<a href="/nope/">x</a>')}, "index.html", "/nope/")

    def test_missing_stylesheet_url_fails(self):
        self.assert_fails_naming(
            {"index.html": page(), "css/site.css": "body{background:url(/img/gone.png)}"}, "css/site.css", "/img/gone.png"
        )

    def test_external_and_fragment_references_are_skipped(self):
        self.assert_passes({
            "index.html": page(
                '<a href="https://example.com/x">a</a><a href="//cdn.example/x.js">b</a><a href="#top">c</a>'
                '<a href="mailto:a@b.co">d</a><img src="data:image/gif;base64,R0lGOD" alt="">'
            ),
        })

    def test_no_pages_fails(self):
        code, err = self.run_check({"css/site.css": "body{}"})
        self.assertEqual(code, 1)
        self.assertIn("no HTML pages", err)

    def test_dangling_aria_labelledby_fails(self):
        self.assert_fails_naming({"index.html": page('<section aria-labelledby="gone"></section>')}, "gone")

    def test_matching_aria_labelledby_passes(self):
        self.assert_passes({"index.html": page('<h2 id="t">x</h2><section aria-labelledby="t"></section>')})

    # Percent-encoding is decoded, as a browser does.

    def test_percent_encoded_space_finds_the_file(self):
        self.assert_passes({"index.html": page('<a href="/my%20file.pdf">x</a>'), "my file.pdf": "x"})

    def test_percent_encoded_non_ascii_finds_the_file(self):
        self.assert_passes({"index.html": page('<a href="/caf%C3%A9.html">x</a>'), "café.html": "x"})

    def test_percent_encoded_reference_to_a_missing_file_still_fails(self):
        self.assert_fails_naming({"index.html": page('<a href="/no%20such.pdf">x</a>')}, "/no%20such.pdf")

    def test_percent_encoded_css_url_finds_the_file(self):
        self.assert_passes({
            "index.html": page(),
            "css/site.css": "body{background:url(../img/my%20pic.png)}",
            "img/my pic.png": "x",
        })

    def test_encoded_null_byte_is_reported_not_a_crash(self):
        code, err = self.run_check({"index.html": page('<a href="/a%00b">x</a>')})
        self.assertEqual(code, 1, err)
        self.assertIn("not a valid path", err)
        self.assertNotIn("Traceback", err)

    def test_encoded_parent_directory_cannot_escape_the_site_root(self):
        self.assert_fails_naming({"index.html": page('<a href="/%2e%2e/%2e%2e/etc/passwd">x</a>')}, "etc/passwd")

    # srcset is parsed the way the HTML spec reads it.

    def test_srcset_urls_split_on_candidates_not_on_every_comma(self):
        script = load_script()
        self.assertEqual(script.srcset_urls("/img/a,b.png 1x, /c.png 2x"), ["/img/a,b.png", "/c.png"])
        self.assertEqual(script.srcset_urls("a.png, b.png 2x"), ["a.png", "b.png"])
        self.assertEqual(script.srcset_urls("a.png 1x,b.png 2x"), ["a.png", "b.png"])
        self.assertEqual(script.srcset_urls("a.png 480w, b.png 800w"), ["a.png", "b.png"])
        self.assertEqual(script.srcset_urls("  a.png  "), ["a.png"])
        self.assertEqual(script.srcset_urls(""), [])

    def test_srcset_url_containing_a_comma_passes_when_the_file_exists(self):
        self.assert_passes({
            "index.html": page('<img srcset="/img/a,b.png 1x, /ok.png 2x" alt="">'),
            "img/a,b.png": "x",
            "ok.png": "x",
        })

    def test_srcset_missing_candidate_fails_and_names_only_that_url(self):
        code, err = self.run_check({
            "index.html": page('<img srcset="/ok.png 1x, /gone.png 2x" alt="">'),
            "ok.png": "x",
        })
        self.assertEqual(code, 1, err)
        self.assertIn("/gone.png", err)
        self.assertNotIn("/ok.png", err)

    # Attributes that name local files but were not checked before.

    def test_video_poster_is_checked(self):
        self.assert_fails_naming({"index.html": page('<video controls poster="/img/poster.webp"></video>')}, "/img/poster.webp")

    def test_existing_video_poster_passes(self):
        self.assert_passes({"index.html": page('<video controls poster="/img/poster.webp"></video>'), "img/poster.webp": "x"})

    def test_preload_imagesrcset_is_checked(self):
        self.assert_fails_naming(
            {"index.html": page(head='<link rel="preload" as="image" imagesrcset="/img/hero.webp 1x">')}, "/img/hero.webp"
        )

    def test_object_data_is_checked(self):
        self.assert_fails_naming({"index.html": page('<object data="/img/diagram.svg"></object>')}, "/img/diagram.svg")

    def test_data_attribute_on_other_elements_is_not_a_reference(self):
        self.assert_passes({"index.html": page('<div data="/not/a/file" data-src="/also/not"></div>')})


if __name__ == "__main__":
    unittest.main()
