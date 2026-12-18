#!/usr/bin/env python3
"""Pins the rules build-windows.yml must keep: dispatch only, private output withheld,
signing secrets only on the GitHub-hosted build step, short-lived artifacts, and the win11 path's
self-hosted job holding no signing secret and reachable only through this workflow's dispatch."""

import re
import unittest
from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / "workflows"
WORKFLOW = WORKFLOWS / "build-windows.yml"
# GitHub-hosted runner labels: every job in every workflow runs on one, except the win11 job below.
HOSTED = re.compile(r"(ubuntu|windows|macos)-[0-9a-z.]+")


def load(path):
    return yaml.safe_load(path.read_text())


class BuildWindowsWorkflowTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = load(WORKFLOW)
        cls.job = cls.doc["jobs"]["build-windows"]
        cls.win11 = cls.doc["jobs"]["build-windows-win11"]

    def test_only_a_manual_dispatch_or_the_master_cut_starts_it(self):
        # workflow_dispatch by hand (make release included), and workflow_call from
        # cut-desktop-release.yml. Never pull_request, push or release.
        triggers = self.doc.get(True) or self.doc.get("on")
        self.assertEqual(set(triggers), {"workflow_dispatch", "workflow_call"})
        call = triggers["workflow_call"]
        self.assertEqual({name for name, spec in call["inputs"].items() if spec.get("required")}, {"ref", "version"})
        self.assertEqual(call["inputs"]["runner"]["default"], "github-hosted")
        self.assertNotIn("win11_label", call["inputs"])
        self.assertEqual(set(call["secrets"]), {"DMG_SOURCE_TOKEN"})

    def test_no_linux_gates_and_no_separate_validate_job(self):
        # No Linux gates anywhere: the Windows build (with its win11 half) and its smoke, no
        # validate job and no skip_linux_gates input.
        self.assertEqual(set(self.doc["jobs"]), {"build-windows-win11", "build-windows", "smoke-windows"})
        self.assertNotIn("needs", self.win11)
        triggers = self.doc.get(True) or self.doc.get("on")
        self.assertNotIn("skip_linux_gates", triggers["workflow_dispatch"]["inputs"])
        self.assertNotIn("skip_linux_gates", WORKFLOW.read_text())

    def test_github_hosted_is_the_default_path(self):
        inputs = (self.doc.get(True) or self.doc.get("on"))["workflow_dispatch"]["inputs"]
        self.assertEqual(inputs["runner"]["default"], "github-hosted")
        self.assertEqual(inputs["runner"]["options"], ["github-hosted", "win11"])
        self.assertFalse(inputs["runner"]["required"])
        self.assertEqual(inputs["win11_label"]["default"], "")
        self.assertFalse(inputs["win11_label"]["required"])
        # The product's release dispatches with ref, version and target only, and gets the hosted build.
        self.assertEqual({name for name, spec in inputs.items() if spec.get("required")}, {"ref", "version"})

    def test_publish_dmg_and_the_release_see_the_same_names_on_both_paths(self):
        # publish-dmg/windows.py and the product's build-windows.mjs read these exactly.
        self.assertEqual(self.doc["run-name"], "Build Windows preview ${{ inputs.version }} ${{ inputs.ref }}")
        self.assertEqual(self.job["name"], "Windows build")
        self.assertEqual(self.doc["jobs"]["smoke-windows"]["name"], "Windows smoke")
        uploads = [s for s in self.job["steps"] if str(s.get("uses", "")).startswith("actions/upload-artifact")]
        self.assertEqual([u["with"]["name"] for u in uploads], ["blowhorn-windows-preview"])

    def test_the_signing_job_is_github_hosted_and_refuses_a_path_that_did_not_build(self):
        self.assertEqual(self.job["runs-on"], "windows-latest")
        self.assertEqual(self.doc["jobs"]["smoke-windows"]["runs-on"], "windows-latest")
        self.assertEqual(self.job["needs"], "build-windows-win11")
        self.assertEqual(self.job["if"], "${{ !cancelled() }}")
        first = self.job["steps"][0]
        self.assertEqual(first["name"], "Check the build path")
        self.assertIn("github-hosted:skipped)", first["run"])
        self.assertIn("win11:success)", first["run"])
        self.assertIn("exit 1", first["run"].split("win11:success)")[1])

    def test_the_win11_path_signs_from_win11_s_output_and_builds_nothing_else_here(self):
        steps = {s.get("name") or s.get("uses"): s for s in self.job["steps"]}
        self.assertEqual(steps["Install the product's pinned Rust toolchain"]["if"], "${{ inputs.runner != 'win11' }}")
        take = steps["Take the engine and the app from win11"]
        self.assertEqual(take["if"], "${{ inputs.runner == 'win11' }}")
        self.assertEqual(take["with"], {"name": "blowhorn-windows-win11-build", "path": "product/desktop"})
        build = steps["Build and sign the installer (output withheld)"]["run"]
        self.assertIn("package=(pnpm package:win)", build)
        self.assertIn("package_part.mjs installer", build)
        names = list(steps)
        self.assertLess(names.index("Take the engine and the app from win11"), names.index("Build and sign the installer (output withheld)"))
        self.assertLess(names.index("Build and sign the installer (output withheld)"), names.index("Check the signatures"))
        self.assertLess(names.index("Check the signatures"), names.index("Stage the installer and its checksum"))

    def test_the_payload_is_checked_in_the_job_before_the_product_checkout(self):
        for job in (self.job, self.win11):
            names = [s.get("name") or s.get("uses") for s in job["steps"]]
            check = names.index("Validate ref and version")
            product = names.index("./.github/actions/checkout-product")
            self.assertLess(check, product)
            self.assertEqual(job["steps"][check]["id"], "resolve")
            self.assertEqual(job["steps"][check]["run"], "python3 .github/scripts/build-windows/resolve.py")
            self.assertIn("steps.resolve.outputs.ref", str(job["steps"][product]))

    def test_time_caps_follow_the_measured_runtimes(self):
        self.assertEqual(self.job["timeout-minutes"], 40)
        self.assertEqual(self.win11["timeout-minutes"], 40)
        text = WORKFLOW.read_text()
        self.assertIn("--timeout-minutes 25", text)
        self.assertIn("--timeout-minutes 5", text)

    def test_signing_secrets_reach_only_the_build_step(self):
        self.assertNotIn("env", self.job)
        carrying = [s["name"] for s in self.job["steps"] if "WINDOWS_PREVIEW" in str(s.get("env", {}))]
        self.assertEqual(len(carrying), 1)
        self.assertIn("Build and sign", carrying[0])
        self.assertEqual(self.job["environment"], "windows-preview-signing")

    def test_the_product_token_goes_only_to_checkout_product(self):
        for job in (self.job, self.win11):
            holders = [s for s in job["steps"] if "DMG_SOURCE_TOKEN" in str(s)]
            self.assertEqual([s["uses"] for s in holders], ["./.github/actions/checkout-product"])

    def test_the_win11_job_holds_no_signing_secret_and_no_environment(self):
        self.assertNotIn("environment", self.win11)
        self.assertEqual(self.win11["env"], {"CSC_IDENTITY_AUTO_DISCOVERY": "false"})
        text = str(self.win11)
        for forbidden in ("WINDOWS_PREVIEW", "windows-preview-signing", "CSC_LINK", "CSC_KEY_PASSWORD"):
            self.assertNotIn(forbidden, text)
        self.assertEqual(re.findall(r"secrets\.\w+", text), ["secrets.DMG_SOURCE_TOKEN"])
        build = next(s for s in self.win11["steps"] if s.get("name") == "Build the engine and the app, unsigned (output withheld)")
        self.assertIn("package_part.mjs build", build["run"])
        self.assertNotIn("electron-builder", str(self.win11))
        self.assertNotIn("package:win;", build["run"])

    def test_the_win11_job_runs_only_under_its_one_time_label_and_refuses_another_runner(self):
        self.assertEqual(self.win11["if"], "${{ inputs.runner == 'win11' && startsWith(inputs.win11_label, 'blowhorn-win11-') }}")
        self.assertEqual(self.win11["runs-on"], "${{ inputs.win11_label }}")
        first = self.win11["steps"][0]
        self.assertEqual(first["name"], "Refuse any runner but win11")
        self.assertEqual(first["env"], {"RUNNER_KIND": "${{ runner.environment }}"})
        self.assertIn('"$RUNNER_KIND" != "self-hosted"', first["run"])

    def test_the_win11_job_has_no_step_that_runs_after_the_job_started_hook_refused_it(self):
        # A nonzero exit of the hook skips default-condition steps only; an unconditional one would still run.
        for step in self.win11["steps"]:
            with self.subTest(step=step.get("name")):
                self.assertNotRegex(str(step.get("if", "")), r"always\(\)|failure\(\)|cancelled\(\)")

    def test_the_win11_handoff_is_the_installer_step_s_input_kept_one_day(self):
        uploads = [s for s in self.win11["steps"] if str(s.get("uses", "")).startswith("actions/upload-artifact")]
        self.assertEqual(len(uploads), 1)
        spec = uploads[0]["with"]
        self.assertEqual(spec["name"], "blowhorn-windows-win11-build")
        self.assertEqual(spec["path"].split(), ["product/desktop/out/", "product/desktop/build/engine/"])
        self.assertEqual(spec["retention-days"], 1)
        self.assertIs(spec["include-hidden-files"], True)
        self.assertEqual(spec["if-no-files-found"], "error")

    def test_only_build_windows_win11_job_leaves_github_hosted_runners(self):
        # Every job of every workflow runs on a GitHub-hosted label, except the win11 job, whose
        # label is this dispatch's one-time input. No workflow names a win11 label, so neither a
        # pull_request nor a push run of this repository's workflows can ask for the win11 runner.
        for path in sorted(WORKFLOWS.glob("*.y*ml")):
            for name, job in (load(path).get("jobs") or {}).items():
                if "uses" in job:
                    continue
                with self.subTest(workflow=path.name, job=name):
                    if (path.name, name) == ("build-windows.yml", "build-windows-win11"):
                        self.assertEqual(job["runs-on"], "${{ inputs.win11_label }}")
                    else:
                        self.assertRegex(str(job.get("runs-on")), HOSTED)
                        self.assertNotIn("self-hosted", str(job.get("runs-on")))
            if path.name != "build-windows.yml":
                self.assertNotIn("win11", path.read_text(), path.name)

    def test_one_artifact_kept_one_day(self):
        # The signing job's one artifact; the win11 job's handoff is pinned above.
        uploads = [s for s in self.job["steps"] if str(s.get("uses", "")).startswith("actions/upload-artifact")]
        self.assertEqual(len(uploads), 1)
        self.assertEqual(uploads[0]["with"]["retention-days"], 1)
        self.assertEqual(uploads[0]["with"]["path"], "dist/")

    def test_the_smoke_job_holds_no_secret_and_no_product_checkout(self):
        smoke = self.doc["jobs"]["smoke-windows"]
        self.assertEqual(smoke["needs"], "build-windows")
        self.assertNotIn("environment", smoke)
        self.assertNotIn("env", smoke)
        text = str(smoke)
        for forbidden in ("secrets.", "checkout-product", "DMG_SOURCE_TOKEN", "WINDOWS_PREVIEW"):
            self.assertNotIn(forbidden, text)

    def test_the_chrome_lab_runs_whatever_the_engine_smoke_said(self):
        steps = {step.get("name"): step for step in self.doc["jobs"]["smoke-windows"]["steps"]}
        self.assertEqual(steps["Chrome, the app and the uninstaller"].get("if"), "${{ !cancelled() }}")
        self.assertNotIn("if", steps["Install, run the engine, uninstall"])

    def test_a_failed_smoke_keeps_the_chrome_lab_s_install_record(self):
        steps = {step.get("name"): step for step in self.doc["jobs"]["smoke-windows"]["steps"]}
        keep = steps["Keep the install and uninstall record"]
        self.assertEqual(keep["if"], "${{ failure() }}")
        self.assertEqual(keep["with"]["path"], "${{ runner.temp }}/lab-record/")
        self.assertIn('LAB_LOG_DIR="$RUNNER_TEMP/lab-record"', steps["Chrome, the app and the uninstaller"]["run"])

    def test_the_smoke_script_prints_labels_never_program_output(self):
        script = (WORKFLOW.parents[1] / "scripts" / "build-windows" / "smoke.py").read_text()
        self.assertIn("capture_output=True", script)
        self.assertNotIn("done.stdout)", script.replace("json.loads(done.stdout)", "").replace("handover_line(done.stdout)", ""))
        # The program's stderr is read only through the strict handover filter, and never printed whole.
        # The one other reader is a crash's panic location and message, kept to PANIC_AT and PANIC_WHY's narrow alphabets.
        self.assertEqual(script.count("done.stderr"), script.count("handover_line(done.stderr)") + script.count("panic_lines(done.stderr)"))
        self.assertIn("PANIC_AT", script)
        self.assertIn("PANIC_WHY", script)
        # The one other reader is `running_from`, which keeps only lines matching a strict process-name-and-count pattern.
        self.assertEqual(
            script.count("done.stdout"),
            script.count("handover_line(done.stdout)")
            + script.count("json.loads(done.stdout)")
            + script.count("in done.stdout.splitlines() if re.fullmatch(")
            + script.count("NOT_AVAILABLE_CODE in done.stdout"),
        )
        self.assertIn('re.fullmatch(r"[A-Za-z0-9._-]{1,60}x\\d{1,3}"', script)
        self.assertNotIn("print(done", script)

    def test_build_output_goes_to_a_log_never_printed(self):
        for job in (self.job, self.win11):
            text = str(job)
            self.assertIn("timed_run.py", text)
            self.assertIn('--log "$RUNNER_TEMP/build-windows/build.log"', text)

    def test_the_signatures_are_checked_where_they_are_made_on_both_paths(self):
        step = next(s for s in self.job["steps"] if s.get("name") == "Check the signatures")
        self.assertEqual(step["run"], "python3 .github/scripts/build-windows/signatures.py product/desktop/release")
        self.assertEqual(step["if"], "${{ inputs.target != 'appx' }}")
        self.assertNotIn("env", step)


if __name__ == "__main__":
    unittest.main()
