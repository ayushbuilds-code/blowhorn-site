#!/usr/bin/env python3
"""Stage the CLI tarball that a signed build-dmg.yml run already cut.

publish-dmg.yml step `make dmg-cli`, after the DMG is downloaded. Public
releases are immutable, so the CLI tarball must be on the draft before it is
published; with DMG_RUN_ID, release.sh attaches the tarball and its .sha256 in
the same `gh release create`, and a release run from any system publishes
without a Mac.

Without DMG_RUN_ID it writes cli=false and stages nothing: release.sh then
waits for a tarball uploaded by the product repository, as before. A
prerelease carries no tarball, so a run id on one stages nothing. With a run
id on a stable version it stages dist/cli/ only when every check holds:

- the run is this repository's build-dmg.yml and completed with success;
- its run name, "Build DMG <version> <ref>", names this release's version and
  the product commit desktop-v<version> (or refs/releases/desktop-v<version>)
  points at (build-dmg/require_signed_ref.py);
- the run's blowhorn-desktop-dmg artifact holds a manifest whose signing_mode
  is developer-id, whose version and ref match, and whose sha256 equals the
  digest of the DMG already downloaded to dist/source.dmg;
- the run's blowhorn-cli-tarball artifact holds exactly
  blowhorn-cli-<version>-macos-universal.tar.gz and its .sha256, and that
  .sha256 names the tarball and matches its bytes.

Both artifacts are kept 1 day: when one has expired, this fails and says to
re-run build-dmg.yml for the same ref and version.

Env: DMG_RUN_ID (empty or a run id), VERSION (vX.Y.Z), GH_TOKEN (actions:
read), GH_REPO, PRODUCT_TOKEN (read-only product source token; sent only to
api.github.com), GITHUB_OUTPUT. Run through make (see the dmg-* targets).
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "build-dmg"))
sys.path.insert(0, str(HERE))
from manifest import ManifestError, parse_manifest  # noqa: E402
from require_signed_ref import RefError, peel, require_signed_ref  # noqa: E402
from windows import RUN_ID, SHA256_LINE, VERSION, gh_json, sha256_file, write_outputs  # noqa: E402

WORKFLOW_PATH = ".github/workflows/build-dmg.yml"
DMG_ARTIFACT = "blowhorn-desktop-dmg"
CLI_ARTIFACT = "blowhorn-cli-tarball"
TITLE = re.compile(r"Build DMG (\S+) ([0-9a-f]{40})")
SOURCE_DMG = Path("dist") / "source.dmg"
OUT = Path("dist") / "cli"


class DmgRunError(ValueError):
    pass


def tarball_name(version: str) -> str:
    return f"blowhorn-cli-{version}-macos-universal.tar.gz"


def check_run(run: dict, repo: str, version: str) -> str:
    """The product commit the run built, once the run is a successful build-dmg.yml run for version."""
    for field, want in (("path", WORKFLOW_PATH), ("status", "completed"), ("conclusion", "success")):
        if run.get(field) != want:
            raise DmgRunError(f"run {field} is {run.get(field)!r}, expected {want!r}")
    for field in ("repository", "head_repository"):
        name = (run.get(field) or {}).get("full_name")
        if name != repo:
            raise DmgRunError(f"run {field} is {name!r}, expected {repo!r}")
    match = TITLE.fullmatch(str(run.get("display_title", "")))
    if not match:
        raise DmgRunError(f"run name {run.get('display_title')!r} is not 'Build DMG <version> <ref>'")
    built, ref = match.groups()
    if built != version:
        raise DmgRunError(f"the run built version {built}, not {version}")
    return ref


def check_artifacts(listing: dict, run_id: str) -> None:
    """Both artifacts exist and none has expired (they are kept 1 day)."""
    found = {item.get("name"): item for item in listing.get("artifacts", [])}
    for name in (DMG_ARTIFACT, CLI_ARTIFACT):
        item = found.get(name)
        if item is None or item.get("expired"):
            state = "has expired" if item else "is not on the run"
            raise DmgRunError(
                f"artifact {name} of run {run_id} {state} (artifacts are kept 1 day); "
                "re-run build-dmg.yml in developer-id mode for the same ref and version and use the new run id, "
                "or send the publish without dmg_run_id and upload the tarball from the product repository"
            )


def check_manifest(path: Path, version: str, ref: str, dmg: Path) -> None:
    try:
        manifest = parse_manifest(path.read_text(encoding="utf-8"))
    except (ManifestError, ValueError) as error:
        raise DmgRunError(f"the run's build-dmg manifest is invalid: {error}") from None
    for field, want in (("signing_mode", "developer-id"), ("version", version), ("ref", ref)):
        if manifest[field] != want:
            raise DmgRunError(f"the run's manifest {field} is {manifest[field]!r}, expected {want!r}")
    actual = sha256_file(dmg)
    if actual != manifest["sha256"]:
        raise DmgRunError(f"the downloaded DMG hashes to {actual}, but the run's manifest says {manifest['sha256']}")


def check_files(folder: Path, version: str) -> tuple[Path, str]:
    tarball = tarball_name(version)
    names = sorted(path.name for path in folder.iterdir())
    if names != sorted([tarball, f"{tarball}.sha256"]):
        raise DmgRunError(f"the artifact holds {names}, expected exactly {tarball} and {tarball}.sha256")
    match = SHA256_LINE.fullmatch((folder / f"{tarball}.sha256").read_text(encoding="ascii", errors="replace"))
    if not match or match.group(2) != tarball:
        raise DmgRunError(f"{tarball}.sha256 is not '<sha256>  {tarball}'")
    actual = sha256_file(folder / tarball)
    if actual != match.group(1):
        raise DmgRunError(f"{tarball} hashes to {actual}, but its .sha256 says {match.group(1)}")
    return folder / tarball, actual


def download(run_id: str, repo: str, name: str, folder: Path) -> None:
    done = subprocess.run(
        ["gh", "run", "download", run_id, "--repo", repo, "--name", name, "--dir", str(folder)],
        capture_output=True,
        text=True,
    )
    if done.returncode != 0:
        raise DmgRunError(f"could not download artifact {name} from run {run_id}: {done.stderr.strip()[:300]}")


def fetch(env: dict, lookup=peel) -> dict:
    run_id = env.get("DMG_RUN_ID", "").strip()
    if not run_id:
        print("dmg-cli: no build-dmg run given; release.sh waits for a tarball uploaded to the draft")
        return {"cli": "false"}
    if not RUN_ID.fullmatch(run_id):
        raise DmgRunError(f"DMG_RUN_ID must be a run id (digits), got {run_id!r}")
    match = VERSION.fullmatch(env.get("VERSION", ""))
    if not match:
        raise DmgRunError(f"VERSION must look like v1.2.3, got {env.get('VERSION', '')!r}")
    version = match.group(1)
    if "-" in version:
        print(f"dmg-cli: prerelease {version} carries no CLI tarball; dmg_run_id is ignored")
        return {"cli": "false"}
    repo = env.get("GH_REPO", "")
    if not repo:
        raise DmgRunError("GH_REPO is required")
    token = env.get("PRODUCT_TOKEN", "")
    if not token:
        raise DmgRunError(f"PRODUCT_TOKEN (DMG_SOURCE_TOKEN) is required to read product tag desktop-v{version}")
    if OUT.exists():
        raise DmgRunError(f"{OUT} already exists; start from a clean dist/")
    if not SOURCE_DMG.is_file():
        raise DmgRunError(f"{SOURCE_DMG} is missing; the DMG must be downloaded first")

    ref = check_run(gh_json("api", f"repos/{repo}/actions/runs/{run_id}"), repo, version)
    check_artifacts(gh_json("api", f"repos/{repo}/actions/runs/{run_id}/artifacts?per_page=100"), run_id)
    try:
        tag = require_signed_ref(ref, version, token, lookup=lookup)
    except RefError as error:
        raise DmgRunError(f"run {run_id} built product commit {ref}, which is not desktop-v{version}: {error}") from None

    with tempfile.TemporaryDirectory(prefix="dmg-run-") as tmp:
        built = Path(tmp) / "dmg"
        download(run_id, repo, DMG_ARTIFACT, built)
        check_manifest(built / "build-dmg-manifest.json", version, ref, SOURCE_DMG)
        folder = Path(tmp) / "cli"
        download(run_id, repo, CLI_ARTIFACT, folder)
        tarball, digest = check_files(folder, version)
        staged = Path(tmp) / "staged"
        staged.mkdir()
        for path in (tarball, tarball.with_name(tarball.name + ".sha256")):
            shutil.copyfile(path, staged / path.name)
        OUT.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(staged), OUT)
    print(f"dmg-cli: run {run_id} built {version} from {tag} ({ref}); staged {tarball.name} (sha256 {digest}) and its .sha256")
    return {"cli": "true", "cli_tarball": tarball.name, "cli_sha256": digest}


def main() -> int:
    try:
        outputs = fetch(dict(os.environ))
    except DmgRunError as error:
        print(f"::error::dmg-cli: {error}", file=sys.stderr)
        return 1
    if os.environ.get("GITHUB_OUTPUT"):
        write_outputs(os.environ["GITHUB_OUTPUT"], outputs)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
