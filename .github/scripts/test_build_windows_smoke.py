#!/usr/bin/env python3
"""The Windows smoke's blowhorn-axi refusal check (`axi_refuses_with_code` in build-windows/smoke.py), run against
stand-in engine and blowhorn-axi programs on any platform.

Intent: the check must keep proving a refusal the installed engine really makes, and must not go stale when a
command it uses becomes answered on Windows. It first named `blowhorn-axi star`, which blowhorn-axi forwards without
--json, so the engine's code never reached its answer and the check failed on every preview build.

The stand-ins answer as the product does: the engine's refusal is the front door's Problem line, written only
into a --json answer; blowhorn-axi's is its TOON error record, relayed from the engine's --json answer, or, in the
`text` mode a text command takes, read from an answer without --json, which carries no code.
"""

import contextlib
import io
import json
import os
import shutil
import stat
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "build-windows"))
import smoke  # noqa: E402

LABEL = "smoke: blowhorn-axi refuses an unanswered command with its code"

# One program for both names: what it does depends on the name it was started as.
STAND_IN = r'''#!/usr/bin/env python3
import json, os, subprocess, sys
from pathlib import Path

me = Path(sys.argv[0]).name
args = sys.argv[1:]
with open(os.environ["STAND_LOG"], "a") as log:
    log.write(json.dumps([me, *args]) + "\n")
if me == "blowhorn.exe":
    if os.environ.get("STAND_CRASH"):
        print("thread 'main' panicked at src/main.rs:1:1:", file=sys.stderr)
        sys.exit(101)
    words = " ".join(a for a in args if not a.startswith("-"))
    if words in json.loads(os.environ["STAND_REFUSED"]):
        sentence = ("this command is not available on Windows yet; run 'blowhorn --help' to see the commands "
                    "this version answers, and update Blowhorn when a newer version is out")
        print("blowhorn: " + sentence, file=sys.stderr)
        if "--json" in args:
            print(json.dumps({"ok": False, "error": sentence, "code": "blowhorn-engine-1028"}))
        sys.exit(1)
    print(json.dumps({"ok": True}) if "--json" in args else "done")
    sys.exit(0)
engine = Path(sys.argv[0]).with_name("blowhorn.exe")
text = os.environ.get("STAND_AXI") == "text"
done = subprocess.run([str(engine), *args] + ([] if text else ["--json"]), capture_output=True, text=True)
if done.returncode == 0:
    print("result:\n  ok: true")
    sys.exit(0)
answer = {} if text else json.loads(done.stdout[done.stdout.find("{"):])
code = answer.get("code") or "failed"
print(f'error:\n  code: {code}\n  detail: "{answer.get("error", "")}"\nhelp[1]:\n  Run `blowhorn-axi --help`')
sys.exit(1)
'''


class AxiRefusesWithCodeTest(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dir, True)
        for name in ("blowhorn.exe", "blowhorn-axi.exe"):
            path = self.dir / name
            path.write_text(STAND_IN)
            path.chmod(path.stat().st_mode | stat.S_IXUSR)
        self.log = self.dir / "calls.log"
        self.log.touch()

    def check(self, refused, axi="relay", crash=False):
        env = dict(os.environ, STAND_LOG=str(self.log), STAND_REFUSED=json.dumps(refused), STAND_AXI=axi)
        if crash:
            env["STAND_CRASH"] = "1"
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            ok = smoke.axi_refuses_with_code(self.dir / "blowhorn.exe", env, self.dir)
        return ok, out.getvalue().strip()

    def axi_calls(self):
        calls = [json.loads(line) for line in self.log.read_text().splitlines()]
        return [call[1:] for call in calls if call[0] == "blowhorn-axi.exe"]

    def test_a_refusal_the_engine_makes_reaches_blowhorn_axi_with_its_code(self):
        ok, said = self.check(["chrome spaces-setup"])
        self.assertTrue(ok)
        self.assertEqual(said, f"{LABEL}: ok")
        self.assertEqual(self.axi_calls(), [["chrome", "spaces-setup", "--dry-run"]])

    def test_a_command_the_engine_answers_now_moves_the_check_to_the_next_refused_one(self):
        ok, said = self.check(["desktop status"])
        self.assertTrue(ok)
        self.assertEqual(said, f"{LABEL}: ok")
        self.assertEqual(self.axi_calls(), [["desktop", "status"]])

    def test_a_refusal_that_reaches_blowhorn_axi_without_its_code_fails(self):
        # What `blowhorn-axi star` answered on the Windows preview: exit 1, `code: failed`.
        ok, said = self.check(["chrome spaces-setup"], axi="text")
        self.assertFalse(ok)
        self.assertEqual(said, f"{LABEL}: failed (exit 0x1)")

    def test_no_refused_candidate_fails_by_name_and_runs_no_blowhorn_axi(self):
        ok, said = self.check([])
        self.assertFalse(ok)
        self.assertEqual(said, f"{LABEL}: failed (no candidate command is refused by this build; name one in REFUSAL_CANDIDATES)")
        self.assertEqual(self.axi_calls(), [])

    def test_an_engine_crash_fails_the_check(self):
        ok, said = self.check(["chrome spaces-setup"], crash=True)
        self.assertFalse(ok)
        self.assertEqual(said, f"{LABEL}: failed (the engine crashed, exit 0x65)")
        self.assertEqual(self.axi_calls(), [])


if __name__ == "__main__":
    unittest.main()
