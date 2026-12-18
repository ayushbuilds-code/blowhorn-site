#!/usr/bin/env python3
"""Stage the Windows preview installer for a draft-release desktop cut, or say why it is left out.

cut-desktop-release.yml's publish job, after it downloads the blowhorn-windows-preview
artifact that build-windows.yml staged in the same run (called through workflow_call,
in parallel with build-dmg.yml). The cut publishes the public draft once, so the
installer has to be on the draft before that, and a Windows failure must never hold
back the Mac release. So this script never fails the job: it writes windows=true only
when every check below holds, and otherwise writes windows=false with the reason in
the log, and the cut publishes the Mac build only.

- the called build-windows job concluded success (WINDOWS_RESULT);
- this run's latest attempt has exactly one "Windows build" and one "Windows smoke"
  job, both concluded success (a skipped smoke is not a verified installer);
- the product commit the cut prepared and built (PRODUCT_REF) is the commit
  desktop-v<version> (or refs/releases/desktop-v<version>) points at, the rule
  publish-dmg/windows.py applies to a dispatched run;
- the artifact holds exactly Blowhorn-<version>-x64-setup.exe and its .sha256, and
  that .sha256 names the installer and matches its bytes;
- the installer's Authenticode signature block carries Blowhorn-Preview.cer, the
  pinned public preview certificate.

The file, checksum and signer checks are publish-dmg/windows.py's own functions, so
both publish paths accept the same installer. On success it stages dist/windows/
with the installer, its .sha256 and Blowhorn-Preview.cer.

Env: WINDOWS_RESULT (needs.windows.result), PRODUCT_REF, VERSION (X.Y.Z),
ARTIFACT_DIR (where the artifact was downloaded; may be missing), GH_TOKEN
(actions: read), GITHUB_REPOSITORY, GITHUB_RUN_ID, PRODUCT_TOKEN (read-only product
source token, sent only to api.github.com), GITHUB_OUTPUT.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "publish-dmg"))
sys.path.insert(0, str(HERE.parent / "build-dmg"))
import windows  # noqa: E402
from require_signed_ref import RefError, peel, require_signed_ref  # noqa: E402

JOBS = windows.JOBS
OUT = windows.OUT


class Omit(Exception):
    """The Windows installer is left out; the message says why."""


def check_jobs(jobs: dict) -> None:
    """Build and smoke each appear once and succeeded. A called workflow's jobs may carry the caller's job name."""
    listed = jobs.get("jobs")
    if not isinstance(listed, list):
        raise Omit("this run's job list is missing")
    for name in JOBS:
        found = [
            job for job in listed
            if job.get("name") == name or str(job.get("name", "")).endswith(f" / {name}")
        ]
        if len(found) != 1:
            raise Omit(f"this run has {len(found)} '{name}' jobs, expected 1")
        if found[0].get("conclusion") != "success":
            raise Omit(f"'{name}' concluded {found[0].get('conclusion')!r}, expected 'success'")


def stage(env: dict, lookup=None, list_jobs=None) -> dict:
    result = env.get("WINDOWS_RESULT", "").strip()
    if result != "success":
        raise Omit(f"the Windows preview build concluded {result or 'unknown'!r}")
    version = env.get("VERSION", "").strip()
    if not version or version.startswith("v"):
        raise Omit(f"VERSION must be X.Y.Z, got {version!r}")
    ref = env.get("PRODUCT_REF", "").strip()
    repo = env.get("GITHUB_REPOSITORY", "")
    run_id = env.get("GITHUB_RUN_ID", "")
    if not repo or not run_id:
        raise Omit("GITHUB_REPOSITORY and GITHUB_RUN_ID are required")
    token = env.get("PRODUCT_TOKEN", "")
    if not token:
        raise Omit("PRODUCT_TOKEN (DMG_SOURCE_TOKEN) is missing, so the product tag cannot be checked")
    artifact = Path(env.get("ARTIFACT_DIR", "") or "windows-artifact")
    if not artifact.is_dir():
        raise Omit(f"the {windows.ARTIFACT} artifact was not downloaded")
    if OUT.exists():
        raise Omit(f"{OUT} already exists")

    jobs = (list_jobs or default_list_jobs)(repo, run_id)
    check_jobs(jobs)
    try:
        tag = require_signed_ref(ref, version, token, lookup=lookup or peel)
    except RefError as error:
        raise Omit(f"the cut built product commit {ref}, which is not desktop-v{version}: {error}") from None
    try:
        exe, digest = windows.check_files(artifact, version)
        windows.check_signer(exe)
    except windows.WindowsError as error:
        raise Omit(str(error)) from None

    with tempfile.TemporaryDirectory(prefix="cut-windows-") as tmp:
        staged = Path(tmp) / "staged"
        staged.mkdir()
        for path in (exe, exe.with_name(exe.name + ".sha256"), windows.CERT):
            shutil.copyfile(path, staged / path.name)
        OUT.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(staged), OUT)
    size = exe.stat().st_size
    print(f"windows: staged {exe.name} ({size} bytes, sha256 {digest}), its .sha256 and {windows.CERT.name}, built from {tag} ({ref})")
    return {"windows": "true", "windows_installer": exe.name, "windows_sha256": digest}


def default_list_jobs(repo: str, run_id: str) -> dict:
    try:
        return windows.gh_json("api", f"repos/{repo}/actions/runs/{run_id}/jobs?filter=latest&per_page=100")
    except windows.WindowsError as error:
        raise Omit(str(error)) from None


def main() -> int:
    env = dict(os.environ)
    try:
        outputs = stage(env)
    except Omit as reason:
        print(f"::warning::windows: omitted from this release, publishing the Mac build only: {reason}")
        outputs = {"windows": "false"}
    except Exception as error:  # never hold back the Mac release
        print(f"::warning::windows: omitted from this release, publishing the Mac build only: unexpected error: {error}")
        outputs = {"windows": "false"}
    if env.get("GITHUB_OUTPUT"):
        windows.write_outputs(env["GITHUB_OUTPUT"], outputs)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
