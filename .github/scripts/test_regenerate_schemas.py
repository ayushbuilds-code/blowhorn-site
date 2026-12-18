"""Pins .github/scripts/regenerate-schemas/regen.py and its workflow."""

import sys
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".github" / "scripts" / "regenerate-schemas"))

import regen  # noqa: E402

TEXT = (ROOT / ".github" / "workflows" / "regenerate-schemas.yml").read_text()
WORKFLOW = yaml.safe_load(TEXT)


class BranchTest(unittest.TestCase):
    def test_plain_branches_pass(self):
        for name in ("inf/regen-x-ab12", "feature/a.b_c-1"):
            self.assertEqual(regen.branch_error(name, "master"), "", name)

    def test_default_branch_is_refused_however_it_is_named(self):
        self.assertTrue(regen.branch_error("master", "master"))
        self.assertTrue(regen.branch_error("main", "master"))
        self.assertTrue(regen.branch_error("trunk", "trunk"))

    def test_hostile_names_are_refused(self):
        for name in ("-x", "a b", "a;rm", "$(id)", "a..b", "a//b", "x.lock", "a/", "a/.b", "a@{1}", "", "a" * 101, "refs/heads/x\nmaster"):
            self.assertTrue(regen.branch_error(name, "master"), repr(name))


class WorkflowTest(unittest.TestCase):
    def test_only_a_manual_dispatch_starts_it(self):
        self.assertEqual(list(WORKFLOW[True]), ["workflow_dispatch"])

    def test_only_the_push_step_sees_the_write_token(self):
        self.assertEqual(TEXT.count("secrets.BLOWHORN_RELEASE_TOKEN"), 1)
        steps = WORKFLOW["jobs"]["regenerate"]["steps"]
        holders = [s["name"] for s in steps if "BLOWHORN_RELEASE_TOKEN" in str(s)]
        self.assertEqual(holders, ["Push one regeneration commit (write token, output withheld)"])

    def test_branch_input_reaches_shell_only_through_env(self):
        for step in WORKFLOW["jobs"]["regenerate"]["steps"]:
            self.assertNotIn("inputs.branch", step.get("run", ""))

    def test_no_force_push(self):
        self.assertNotIn("--force", (ROOT / ".github/scripts/regenerate-schemas/regen.py").read_text())


if __name__ == "__main__":
    unittest.main()
