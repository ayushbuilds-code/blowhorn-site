#!/usr/bin/env python3
"""Regenerate the private product's schema outputs and push one commit.

Run by regenerate-schemas.yml on this public repository's runners, so its logs
are public. Every command's output goes to a log under RUNNER_TEMP that is
never printed; only the fixed labels below and exit statuses are.

Subcommands:
  check BRANCH   refuse an unsafe branch name or blowhorn's default branch
  generate       run `make schemas-generate` in the product checkout
  push BRANCH    commit and push the changes to BRANCH only, never forced; the
                 token is read from BLOWHORN_RELEASE_TOKEN and set only in the
                 environment of this one process

Exit status: 0 on success or when nothing changed, else non-zero.
"""

from __future__ import annotations

import base64
import os
import re
import subprocess
import sys
from pathlib import Path

PRODUCT_REPO = "https://github.com/blowhorn-ai/blowhorn.git"
BRANCH = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$")
ALWAYS_REFUSED = {"master", "main", "HEAD"}
COMMIT_MESSAGE = "chore(schemas): regenerate schema outputs"


def branch_error(name: str, default_branch: str = "") -> str:
    """Return why a branch name is unsafe or a protected target, else ''."""
    if not BRANCH.fullmatch(name) or ".." in name or "//" in name or name.endswith(("/", ".", ".lock")) or "/." in name or "@{" in name:
        return "branch name is not a plain branch name"
    if name in ALWAYS_REFUSED or (default_branch and name == default_branch):
        return "branch is the default branch"
    return ""


def _log(args: list[str], cwd: str | None = None, env: dict[str, str] | None = None) -> int:
    """Run a command with all output appended to the private log, not printed."""
    path = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "regenerate-schemas.log"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("ab") as log:
        return subprocess.run(args, cwd=cwd, env=env, stdout=log, stderr=log, stdin=subprocess.DEVNULL).returncode


def _out(args: list[str], cwd: str | None = None, env: dict[str, str] | None = None) -> tuple[int, str]:
    done = subprocess.run(args, cwd=cwd, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return done.returncode, done.stdout


def _default_branch(env: dict[str, str]) -> str:
    code, out = _out(["git", "ls-remote", "--symref", PRODUCT_REPO, "HEAD"], env=env)
    match = re.match(r"ref: refs/heads/(\S+)\tHEAD", out) if code == 0 else None
    return match.group(1) if match else ""


def _auth_env(token: str) -> dict[str, str]:
    basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
    env = {k: v for k, v in os.environ.items() if k != "BLOWHORN_RELEASE_TOKEN"}
    env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="http.https://github.com/.extraheader", GIT_CONFIG_VALUE_0=f"AUTHORIZATION: basic {basic}", GIT_TERMINAL_PROMPT="0")
    return env


def cmd_check(name: str) -> int:
    token = os.environ.get("DMG_SOURCE_TOKEN", "")
    default = _default_branch(_auth_env(token)) if token else ""
    if not default:
        print("branch check: default branch unknown")
        return 1
    error = branch_error(name, default)
    print(f"branch check: {'refused, ' + error if error else 'ok'}")
    return 1 if error else 0


def cmd_generate() -> int:
    product = os.environ["PRODUCT_DIR"]
    status = _log(["make", "schemas-generate"], cwd=product)
    print(f"schemas-generate: exit {status}")
    return status


def cmd_push(name: str) -> int:
    product = os.environ["PRODUCT_DIR"]
    token = os.environ.pop("BLOWHORN_RELEASE_TOKEN", "")
    if not token:
        print("push: token not available")
        return 1
    env = _auth_env(token)
    default = _default_branch(env)
    error = branch_error(name, default) if default else "default branch unknown"
    if error:
        print(f"push: refused, {error}")
        return 1
    code, changed = _out(["git", "status", "--porcelain"], cwd=product)
    if code != 0:
        print(f"status: exit {code}")
        return code
    if not changed.strip():
        print("push: no files changed, nothing pushed")
        return 0
    steps = [
        ["git", "add", "-A"],
        ["git", "-c", "user.name=blowhorn-site regenerate", "-c", "user.email=noreply@users.noreply.github.com", "commit", "-s", "-m", COMMIT_MESSAGE],
        ["git", "push", "origin", f"HEAD:refs/heads/{name}"],
    ]
    for label, args in zip(("add", "commit", "push"), steps):
        status = _log(args, cwd=product, env=env)
        print(f"{label}: exit {status}")
        if status:
            return status
    print("push: one regeneration commit pushed")
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["check"] and len(argv) == 2:
        return cmd_check(argv[1])
    if argv == ["generate"]:
        return cmd_generate()
    if argv[:1] == ["push"] and len(argv) == 2:
        return cmd_push(argv[1])
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
