#!/usr/bin/env python3
"""Tests for publish-dmg/dmg_run.py (make dmg-cli): the CLI tarball a signed build-dmg.yml run cut.

The tarball goes on the draft only from a successful developer-id build-dmg.yml run of this
release's version and desktop-vX.Y.Z commit whose manifest digest equals the downloaded DMG and
whose tarball matches its .sha256. Without a run id nothing happens. Tests use a stub `gh` and an
injected tag lookup and never talk to GitHub.
"""

from __future__ import annotations

import hashlib
import json
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "publish-dmg"))
import dmg_run  # noqa: E402

REPO = "blowhorn-ai/blowhorn-site"
REF = "83f9b1f174ac6989f2cbbd5a10b2fc0fb094bcdb"
OTHER = "f3f140cdc84b6f2e65c896858d18bf7d01bab702"
RUN_ID = "47494262873"
TARBALL = "blowhorn-cli-3.0.5-macos-universal.tar.gz"
DMG_BYTES = b"signed dmg bytes"
TAR_BYTES = b"cli tarball bytes"


def good_run(**changes) -> dict:
    run = {
        "path": ".github/workflows/build-dmg.yml",
        "status": "completed",
        "conclusion": "success",
        "display_title": f"Build DMG 3.0.5 {REF}",
        "repository": {"full_name": REPO},
        "head_repository": {"full_name": REPO},
    }
    run.update(changes)
    return run


def manifest(**changes) -> dict:
    data = {
        "dmg_name": "Blowhorn-3.0.5-universal.dmg",
        "ref": REF,
        "sha256": hashlib.sha256(DMG_BYTES).hexdigest(),
        "signing_mode": "developer-id",
        "size_bytes": len(DMG_BYTES),
        "version": "3.0.5",
    }
    data.update(changes)
    return data


def artifacts(expired: tuple = ()) -> dict:
    return {"artifacts": [{"name": n, "expired": n in expired} for n in (dmg_run.DMG_ARTIFACT, dmg_run.CLI_ARTIFACT)]}


STUB_GH = r"""#!/usr/bin/env python3
import json, os, shutil, sys
from pathlib import Path
state = Path(os.environ["GH_STUB_STATE"])
args = sys.argv[1:]
if args[:1] == ["api"]:
    name = "artifacts.json" if "/artifacts" in args[1] else "run.json"
    print((state / name).read_text())
    sys.exit(0)
if args[:2] == ["run", "download"]:
    source = state / args[args.index("--name") + 1]
    if not source.exists():
        sys.stderr.write("no valid artifacts found to download\n")
        sys.exit(1)
    shutil.copytree(source, Path(args[args.index("--dir") + 1]))
    sys.exit(0)
sys.stderr.write("unexpected gh " + " ".join(args) + "\n")
sys.exit(2)
"""


class CheckTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def test_a_successful_build_dmg_run_gives_its_product_ref(self):
        self.assertEqual(dmg_run.check_run(good_run(), REPO, "3.0.5"), REF)

    def test_each_run_property_must_match(self):
        for change in (
            {"path": ".github/workflows/build-windows.yml"},
            {"status": "in_progress"},
            {"conclusion": "failure"},
            {"repository": {"full_name": "someone/fork"}},
            {"display_title": "Build DMG 3.0.5"},
            {"display_title": f"Build DMG 3.0.4 {REF}"},
        ):
            with self.subTest(change=change), self.assertRaises(dmg_run.DmgRunError):
                dmg_run.check_run(good_run(**change), REPO, "3.0.5")

    def test_an_expired_artifact_fails_and_names_the_remedy(self):
        dmg_run.check_artifacts(artifacts(), RUN_ID)
        for gone in (dmg_run.CLI_ARTIFACT, dmg_run.DMG_ARTIFACT):
            with self.assertRaisesRegex(dmg_run.DmgRunError, "has expired.*re-run build-dmg.yml"):
                dmg_run.check_artifacts(artifacts(expired=(gone,)), RUN_ID)
        with self.assertRaisesRegex(dmg_run.DmgRunError, "is not on the run"):
            dmg_run.check_artifacts({"artifacts": []}, RUN_ID)

    def test_the_manifest_must_be_developer_id_and_match_the_downloaded_dmg(self):
        dmg = self.root / "source.dmg"
        dmg.write_bytes(DMG_BYTES)
        path = self.root / "m.json"
        path.write_text(json.dumps(manifest()))
        dmg_run.check_manifest(path, "3.0.5", REF, dmg)
        for change in ({"signing_mode": "adhoc"}, {"ref": OTHER}, {"sha256": "0" * 64}):
            path.write_text(json.dumps(manifest(**change)))
            with self.subTest(change=change), self.assertRaises(dmg_run.DmgRunError):
                dmg_run.check_manifest(path, "3.0.5", REF, dmg)

    def test_the_tarball_must_match_its_sha256(self):
        folder = self.root / "cli"
        folder.mkdir()
        (folder / TARBALL).write_bytes(TAR_BYTES)
        digest = hashlib.sha256(TAR_BYTES).hexdigest()
        (folder / f"{TARBALL}.sha256").write_text(f"{digest}  {TARBALL}\n")
        path, got = dmg_run.check_files(folder, "3.0.5")
        self.assertEqual((path.name, got), (TARBALL, digest))
        (folder / f"{TARBALL}.sha256").write_text(f"{'0' * 64}  {TARBALL}\n")
        with self.assertRaisesRegex(dmg_run.DmgRunError, "hashes to"):
            dmg_run.check_files(folder, "3.0.5")
        (folder / "extra").write_text("x")
        with self.assertRaisesRegex(dmg_run.DmgRunError, "expected exactly"):
            dmg_run.check_files(folder, "3.0.5")


class FetchTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.state = root / "state"
        self.state.mkdir()
        bindir = root / "bin"
        bindir.mkdir()
        stub = bindir / "gh"
        stub.write_text(STUB_GH)
        stub.chmod(stub.stat().st_mode | stat.S_IEXEC)
        self.work = root / "work"
        (self.work / "dist").mkdir(parents=True)
        (self.work / "dist" / "source.dmg").write_bytes(DMG_BYTES)
        (self.state / "run.json").write_text(json.dumps(good_run()))
        (self.state / "artifacts.json").write_text(json.dumps(artifacts()))
        dmg = self.state / dmg_run.DMG_ARTIFACT
        dmg.mkdir()
        (dmg / "build-dmg-manifest.json").write_text(json.dumps(manifest()))
        cli = self.state / dmg_run.CLI_ARTIFACT
        cli.mkdir()
        (cli / TARBALL).write_bytes(TAR_BYTES)
        (cli / f"{TARBALL}.sha256").write_text(f"{hashlib.sha256(TAR_BYTES).hexdigest()}  {TARBALL}\n")
        self.env = {"DMG_RUN_ID": RUN_ID, "VERSION": "v3.0.5", "GH_REPO": REPO, "PRODUCT_TOKEN": "product-test"}
        self.lookups: list[str] = []
        cwd = os.getcwd()
        os.chdir(self.work)
        self.addCleanup(os.chdir, cwd)
        for key, value in (("PATH", f"{bindir}{os.pathsep}{os.environ['PATH']}"), ("GH_STUB_STATE", str(self.state))):
            old = os.environ.get(key)
            os.environ[key] = value
            self.addCleanup(os.environ.__setitem__, key, old) if old is not None else self.addCleanup(os.environ.pop, key, None)

    def lookup(self, points_at: str = REF):
        def peel(token, name):
            self.lookups.append(name)
            return points_at if name == "tags/desktop-v3.0.5" else None

        return peel

    def staged(self) -> list[str]:
        out = self.work / "dist" / "cli"
        return sorted(p.name for p in out.iterdir()) if out.exists() else []

    def test_no_run_id_stages_nothing_and_looks_up_nothing(self):
        self.assertEqual(dmg_run.fetch({**self.env, "DMG_RUN_ID": ""}, lookup=self.lookup()), {"cli": "false"})
        self.assertEqual((self.staged(), self.lookups), ([], []))

    def test_a_prerelease_carries_no_tarball(self):
        self.assertEqual(dmg_run.fetch({**self.env, "VERSION": "v3.0.5-beta.1"}, lookup=self.lookup()), {"cli": "false"})
        self.assertEqual(self.staged(), [])

    def test_a_verified_run_stages_the_tarball_and_its_sha256(self):
        out = dmg_run.fetch(self.env, lookup=self.lookup())
        self.assertEqual(out["cli"], "true")
        self.assertEqual(out["cli_sha256"], hashlib.sha256(TAR_BYTES).hexdigest())
        self.assertEqual(self.staged(), [TARBALL, f"{TARBALL}.sha256"])
        self.assertEqual(self.lookups, ["tags/desktop-v3.0.5"])

    def test_a_tag_on_another_commit_stages_nothing(self):
        with self.assertRaisesRegex(dmg_run.DmgRunError, "not desktop-v3.0.5"):
            dmg_run.fetch(self.env, lookup=self.lookup(points_at=OTHER))
        self.assertEqual(self.staged(), [])

    def test_a_manifest_for_another_dmg_stages_nothing(self):
        (self.work / "dist" / "source.dmg").write_bytes(b"a different dmg")
        with self.assertRaisesRegex(dmg_run.DmgRunError, "downloaded DMG hashes to"):
            dmg_run.fetch(self.env, lookup=self.lookup())
        self.assertEqual(self.staged(), [])

    def test_an_expired_artifact_stages_nothing(self):
        (self.state / "artifacts.json").write_text(json.dumps(artifacts(expired=(dmg_run.CLI_ARTIFACT,))))
        with self.assertRaisesRegex(dmg_run.DmgRunError, "has expired"):
            dmg_run.fetch(self.env, lookup=self.lookup())
        self.assertEqual(self.staged(), [])

    def test_a_malformed_run_id_is_refused(self):
        with self.assertRaises(dmg_run.DmgRunError):
            dmg_run.fetch({**self.env, "DMG_RUN_ID": "12; rm"}, lookup=self.lookup())


if __name__ == "__main__":
    unittest.main()
