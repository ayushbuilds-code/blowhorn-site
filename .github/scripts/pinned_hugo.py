"""Run the pinned Hugo from a test the way `npm run` runs it.

`make setup` installs hugo-extended, postcss and Dart Sass (sass-embedded).
Hugo finds postcss in node_modules/.bin by itself, but it looks for the `sass`
binary only on PATH, and Docsy's stylesheet needs it. The `_hugo` npm script
puts tools/sass (whose `sass` always runs sass-embedded's native compiler, see
that file) ahead of node_modules/.bin; a test that calls Hugo directly has to
do the same, or every build that renders a docs page fails on Dart Sass.
"""

import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BIN = ROOT / "node_modules" / ".bin"
SASS = ROOT / "tools" / "sass"


def hugo_binary():
    """The pinned hugo, else a system one, else None."""
    pinned = BIN / "hugo"
    return str(pinned) if pinned.is_file() else shutil.which("hugo")


def run_hugo(args):
    """Run hugo with args and PATH as `npm run _hugo` sets it, capturing text output."""
    env = dict(os.environ)
    env["PATH"] = os.pathsep.join(filter(None, (str(SASS), str(BIN), env.get("PATH"))))
    return subprocess.run([hugo_binary(), *args], capture_output=True, text=True, check=False, env=env)
