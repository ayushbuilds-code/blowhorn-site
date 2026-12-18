#!/usr/bin/env python3
"""Fail if committed pull request content adds an em dash.

The project writes hyphens, not em dashes. Ordinary hyphens and
double-hyphen command flags are allowed. This check inspects added lines
in the committed diff between the pull request base and head. It does not
inspect the pull request title or body.

Run with `make pr-emdash` (CI runs it too). In GitHub Actions the script
reads the base and head commit SHAs from PR_BASE_SHA and PR_HEAD_SHA, or
from the pull_request event. For a local run, pass --base-sha and
--head-sha, set those environment variables, or use the defaults
origin/master and HEAD. A saved unified diff can be checked with
--diff-file.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

EM_DASH = "\u2014"
# Named and numeric HTML entities for the same character.
ENTITY_RE = re.compile(r"&(?:mdash|#0*8212|#x0*2014);", re.IGNORECASE)
HUNK_RE = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")

FAIL_MESSAGE = (
    "Committed content adds an em dash (Unicode U+2014 or an HTML entity "
    "for it). Use a hyphen (-) instead."
)


def contains_em_dash(text: str | None) -> bool:
    if not text:
        return False
    return EM_DASH in text or ENTITY_RE.search(text) is not None


def load_event(path: str | None) -> dict:
    if not path:
        return {}
    event_path = Path(path)
    if not event_path.is_file():
        return {}
    try:
        data = json.loads(event_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def event_pr(event: dict) -> dict:
    pr = event.get("pull_request") or {}
    return pr if isinstance(pr, dict) else {}


def diff_from_git(repo: Path, base_sha: str, head_sha: str) -> str:
    result = subprocess.run(
        [
            "git",
            "-C",
            str(repo),
            "-c",
            "core.quotePath=false",
            "diff",
            "--no-ext-diff",
            "--no-color",
            "--unified=0",
            "--find-renames",
            f"{base_sha}...{head_sha}",
        ],
        check=True,
        capture_output=True,
    )
    return result.stdout.decode("utf-8", errors="replace")


def added_lines(diff: str) -> list[tuple[str, int, str]]:
    """Return (path, new line number, text) for each added diff line."""
    added = []
    path = None
    new_line = None
    expect_new_file_header = False

    for line in diff.splitlines():
        if line.startswith("diff --git "):
            path = None
            new_line = None
            expect_new_file_header = False
            continue
        if line.startswith("--- "):
            expect_new_file_header = True
            continue
        if expect_new_file_header and line.startswith("+++ "):
            header_path = line[4:]
            if header_path == "/dev/null":
                path = None
            elif header_path.startswith("b/"):
                path = header_path[2:]
            else:
                path = header_path
            expect_new_file_header = False
            continue
        expect_new_file_header = False

        hunk = HUNK_RE.match(line)
        if hunk:
            new_line = int(hunk.group(1))
            continue
        if path is None or new_line is None:
            continue
        if line.startswith("+"):
            added.append((path, new_line, line[1:]))
            new_line += 1
        elif line.startswith("-") or line.startswith("\\"):
            continue
        else:
            # Unified diffs generated here use zero context. This branch
            # keeps the parser correct if a saved diff has context lines.
            new_line += 1

    return added


def check_diff(diff: str) -> list[str]:
    failures = []
    for path, line_number, text in added_lines(diff):
        if contains_em_dash(text):
            failures.append(f"{path}:{line_number}: {FAIL_MESSAGE}")
    return failures


def resolve_diff(args: argparse.Namespace) -> str:
    if args.diff_file:
        return Path(args.diff_file).read_text(encoding="utf-8", errors="replace")

    event = load_event(os.environ.get("GITHUB_EVENT_PATH"))
    pr = event_pr(event)
    base_sha = (
        args.base_sha
        or os.environ.get("PR_BASE_SHA")
        or (pr.get("base") or {}).get("sha")
        or "origin/master"
    )
    head_sha = (
        args.head_sha
        or os.environ.get("PR_HEAD_SHA")
        or (pr.get("head") or {}).get("sha")
        or "HEAD"
    )
    repo = Path(args.repo or os.environ.get("GITHUB_WORKSPACE") or ".")
    return diff_from_git(repo, str(base_sha), str(head_sha))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-sha", help="Base commit SHA for git diff")
    parser.add_argument("--head-sha", help="Head commit SHA for git diff")
    parser.add_argument("--repo", help="Git checkout to diff (default: cwd)")
    parser.add_argument("--diff-file", help="Read a saved unified diff from this file")
    args = parser.parse_args(argv)
    try:
        diff = resolve_diff(args)
    except subprocess.CalledProcessError as exc:
        detail = (exc.stderr or exc.stdout or b"").decode("utf-8", "replace").strip()
        print(f"error: git diff failed: {detail}", file=sys.stderr)
        return 2
    failures = check_diff(diff)
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
