#!/usr/bin/env python3
"""Fail if a built docs page contains a <del> element.

Goldmark's strikethrough extension is off in hugo.toml (issue #1146). Before
that, bare ~/ paths in the generated CLI reference paired as ~~ and rendered as
<del>, hiding real paths from readers. This check scans the built docs pages
and fails if any <del> element appears, so a config change or a raw HTML tag
cannot
bring the bug back silently.

Usage:
  python3 .github/scripts/check_docs_strikethrough.py public
"""

from __future__ import annotations

import argparse
import sys
from html.parser import HTMLParser
from pathlib import Path


class DelCounter(HTMLParser):
    """Count real <del> start tags, ignoring comments and script text."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self.count = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "del":
            self.count += 1

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "del":
            self.count += 1


def findings_for_html(html: str, label: str) -> list[str]:
    """Return one failure per <del> element in one HTML document."""
    parser = DelCounter()
    parser.feed(html)
    parser.close()
    return [
        f"{label}: contains a <del> element; strikethrough must stay off in docs"
        for _ in range(parser.count)
    ]


def iter_docs_html(root: Path) -> list[Path]:
    docs = root / "docs"
    if not docs.is_dir():
        return []
    files = [p for p in docs.rglob("*.html") if p.is_file()]
    files.sort()
    return files


def check_build(root: Path) -> list[str]:
    if not root.is_dir():
        return [f"{root}: not a directory"]
    files = iter_docs_html(root)
    if not files:
        return [f"{root / 'docs'}: no HTML files to check"]
    findings: list[str] = []
    for path in files:
        text = path.read_text(encoding="utf-8", errors="replace")
        rel = path.relative_to(root).as_posix()
        findings.extend(findings_for_html(text, rel))
    return findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "build_dir",
        type=Path,
        help="Hugo output directory (public or public-internal)",
    )
    args = parser.parse_args(argv)
    findings = check_build(args.build_dir)
    if findings:
        print("Strikethrough found in the built docs:", file=sys.stderr)
        for item in findings:
            print(f"  {item}", file=sys.stderr)
        print(
            f"{len(findings)} docs page(s) contain <del>. Check that "
            "markup.goldmark.extensions.strikethrough stays disabled in hugo.toml.",
            file=sys.stderr,
        )
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
