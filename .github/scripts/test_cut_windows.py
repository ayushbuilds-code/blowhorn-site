#!/usr/bin/env python3
"""Tests for the Windows preview installer on a draft-release desktop cut.

cut-desktop-release.yml calls build-windows.yml next to build-dmg.yml and
attaches the installer to the public draft only when it verifies. A Windows
failure must leave the Mac release alone: stage_cut_windows.py then reports
windows=false instead of failing. attach_dmg.py uploads the staged installer,
its .sha256 and Blowhorn-Preview.cer to the public draft before publishing it.
These tests use an injected job list and product-tag lookup, never GitHub.
"""

from __future__ import annotations

import hashlib
import os
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE / "release-desktop"))
sys.path.insert(0, str(HERE / "publish-dmg"))
import attach_dmg  # noqa: E402
import stage_cut_windows as stage  # noqa: E402
import windows  # noqa: E402

REF = "83f9b1f174ac6989f2cbbd5a10b2fc0fb094bcdb"
OTHER = "f3f140cdc84b6f2e65c896858d18bf7d01bab702"
EXE = "Blowhorn-3.0.5-x64-setup.exe"
CERT = windows.CERT.read_bytes()


def make_pe(cert: bytes | None = CERT) -> bytes:
    magic, directories = 0x10B, windows.DATA_DIRECTORIES[0x10B]
    pe = 0x80
    head = bytearray(pe + 24 + directories + 16 * 8)
    head[:2] = b"MZ"
    struct.pack_into("<I", head, 0x3C, pe)
    head[pe : pe + 4] = b"PE\0\0"
    struct.pack_into("<H", head, pe + 24, magic)
    struct.pack_into("<I", head, pe + 24 + directories - 4, 16)
    body = bytes(head) + b"\0" * 512
    if cert is None:
        return body
    blob = struct.pack("<IHH", 8 + 4 + len(cert) + 4, 0x200, 2) + b"\x30\x82\x00\x00" + cert + b"tail"
    struct.pack_into("<II", head, pe + 24 + directories + 8 * windows.SECURITY_ENTRY, len(body), len(blob))
    return bytes(head) + b"\0" * 512 + blob


def jobs(build="success", smoke="success", prefix="Build and sign the Windows preview / ") -> dict:
    return {"jobs": [
        {"name": "Prepare the private release", "conclusion": "success"},
        {"name": f"{prefix}Windows build", "conclusion": build},
        {"name": f"{prefix}Windows smoke", "conclusion": smoke},
    ]}


class StageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.cwd = os.getcwd()
        os.chdir(self.dir)
        self.artifact = self.dir / "windows-artifact"
        self.write_artifact(make_pe())
        self.output = self.dir / "output"
        self.env = {
            "WINDOWS_RESULT": "success",
            "PRODUCT_REF": REF,
            "VERSION": "3.0.5",
            "ARTIFACT_DIR": str(self.artifact),
            "GITHUB_REPOSITORY": "blowhorn-ai/blowhorn-site",
            "GITHUB_RUN_ID": "1",
            "PRODUCT_TOKEN": "read-only",
            "GITHUB_OUTPUT": str(self.output),
        }

    def tearDown(self):
        os.chdir(self.cwd)
        self.tmp.cleanup()

    def write_artifact(self, exe_bytes: bytes, sha_line: str | None = None):
        self.artifact.mkdir(exist_ok=True)
        (self.artifact / EXE).write_bytes(exe_bytes)
        digest = hashlib.sha256(exe_bytes).hexdigest()
        (self.artifact / f"{EXE}.sha256").write_text(sha_line or f"{digest}  {EXE}\n")

    def run_main(self, job_list=None, tag_sha=REF):
        listed = jobs() if job_list is None else job_list
        with mock.patch.dict(os.environ, self.env, clear=True), \
             mock.patch.object(stage, "default_list_jobs", lambda repo, run: listed), \
             mock.patch.object(stage, "peel", lambda token, name: tag_sha if name == "tags/desktop-v3.0.5" else None):
            code = stage.main()
        return code, self.output.read_text()

    def staged(self):
        return sorted(p.name for p in (self.dir / "dist" / "windows").iterdir())

    def test_a_verified_build_stages_the_installer_its_sha256_and_the_certificate(self):
        code, out = self.run_main()
        self.assertEqual(code, 0)
        self.assertIn("windows=true", out)
        self.assertEqual(self.staged(), sorted([EXE, f"{EXE}.sha256", "Blowhorn-Preview.cer"]))
        self.assertEqual((self.dir / "dist" / "windows" / "Blowhorn-Preview.cer").read_bytes(), CERT)

    def test_bare_job_names_are_accepted_too(self):
        code, out = self.run_main(jobs(prefix=""))
        self.assertEqual(code, 0)
        self.assertIn("windows=true", out)

    def test_a_failed_windows_build_is_left_out_without_failing(self):
        self.env["WINDOWS_RESULT"] = "failure"
        code, out = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual(out, "windows=false\n")
        self.assertFalse((self.dir / "dist").exists())

    def test_a_failed_or_skipped_smoke_is_left_out(self):
        for smoke in ("failure", "skipped"):
            with self.subTest(smoke=smoke):
                self.output.unlink(missing_ok=True)
                code, out = self.run_main(jobs(smoke=smoke))
                self.assertEqual(code, 0)
                self.assertEqual(out, "windows=false\n")

    def test_a_commit_other_than_the_product_tag_is_left_out(self):
        code, out = self.run_main(tag_sha=OTHER)
        self.assertEqual(code, 0)
        self.assertEqual(out, "windows=false\n")

    def test_a_missing_artifact_is_left_out(self):
        self.env["ARTIFACT_DIR"] = str(self.dir / "nowhere")
        code, out = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual(out, "windows=false\n")

    def test_a_checksum_mismatch_is_left_out(self):
        self.write_artifact(make_pe(), sha_line=f"{'0' * 64}  {EXE}\n")
        code, out = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual(out, "windows=false\n")

    def test_an_installer_not_signed_with_the_preview_certificate_is_left_out(self):
        self.write_artifact(make_pe(cert=None))
        code, out = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual(out, "windows=false\n")

    def test_a_missing_product_token_is_left_out(self):
        self.env["PRODUCT_TOKEN"] = ""
        code, out = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual(out, "windows=false\n")


class AttachWindowsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.dmg = self.dir / "Blowhorn-3.0.5-universal.dmg"
        self.dmg.write_bytes(b"dmg")
        self.dmg_digest = attach_dmg.sha256_of(self.dmg)
        self.manifest = self.dir / "build-dmg-manifest.json"
        import json
        self.manifest.write_text(json.dumps({
            "version": "3.0.5", "ref": REF, "signing_mode": "developer-id",
            "sha256": self.dmg_digest, "size_bytes": 3, "dmg_name": self.dmg.name,
        }))
        self.tarball = self.dir / "blowhorn-cli-3.0.5-macos-universal.tar.gz"
        self.tarball.write_bytes(b"cli")
        self.tarball_sha = self.dir / f"{self.tarball.name}.sha256"
        self.tarball_sha.write_text(f"{attach_dmg.sha256_of(self.tarball)}  {self.tarball.name}\n")
        self.win = self.dir / "windows"
        self.win.mkdir()
        (self.win / EXE).write_bytes(make_pe())
        (self.win / f"{EXE}.sha256").write_text(f"{attach_dmg.sha256_of(self.win / EXE)}  {EXE}\n")
        self.sizes = {
            self.dmg.name: (3, self.dmg_digest),
            self.tarball.name: (3, attach_dmg.sha256_of(self.tarball)),
            EXE: ((self.win / EXE).stat().st_size, attach_dmg.sha256_of(self.win / EXE)),
            f"{EXE}.sha256": ((self.win / f"{EXE}.sha256").stat().st_size, attach_dmg.sha256_of(self.win / f"{EXE}.sha256")),
            "Blowhorn-Preview.cer": (len(CERT), hashlib.sha256(CERT).hexdigest()),
        }
        self.calls = []

    def tearDown(self):
        self.tmp.cleanup()

    def run_gh(self, args, token, timeout=120):
        self.calls.append(tuple(args))
        if args[:2] == ["release", "view"]:
            return "true"
        return ""

    def digest(self, repo, tag, name, token):
        return self.sizes[name]

    def attach(self, version="3.0.5", windows_dir=None, cli=True):
        return attach_dmg.attach(
            dmg=self.dmg if version == "3.0.5" else self.dmg,
            manifest_path=self.manifest,
            version=version,
            site_tag=f"v{version}",
            product_token="p",
            site_token="s",
            cli_tarball=self.tarball if cli else None,
            cli_sha256_file=self.tarball_sha if cli else None,
            windows_dir=windows_dir,
            run_gh=self.run_gh,
            read_digest=self.digest,
        )

    def site_uploads(self):
        return [c[3].split("#")[-1].split("/")[-1] for c in self.calls
                if c[:3] == ("release", "upload", "v3.0.5")]

    def test_windows_assets_go_on_the_public_draft_before_it_is_published(self):
        result = self.attach(windows_dir=self.win)
        self.assertEqual(result["windows_installer"], EXE)
        uploads = self.site_uploads()
        for name in (EXE, f"{EXE}.sha256", "Blowhorn-Preview.cer"):
            self.assertIn(name, uploads)
        publish = self.calls.index(("release", "edit", "v3.0.5", "--repo", "blowhorn-ai/blowhorn-site", "--draft=false"))
        last_windows = max(i for i, c in enumerate(self.calls) if c[:3] == ("release", "upload", "v3.0.5") and "Blowhorn-Preview.cer" in c[3])
        self.assertLess(last_windows, publish)
        private = [c for c in self.calls if c[:3] == ("release", "upload", "desktop-v3.0.5")]
        self.assertFalse(any(EXE in c[3] for c in private))

    def test_without_a_windows_dir_nothing_windows_is_uploaded(self):
        result = self.attach()
        self.assertNotIn("windows_installer", result)
        self.assertFalse(any(EXE in name for name in self.site_uploads()))

    def test_a_tampered_staged_installer_stops_before_publishing(self):
        (self.win / EXE).write_bytes(make_pe() + b"x")
        with self.assertRaises(attach_dmg.AttachError):
            self.attach(windows_dir=self.win)
        self.assertNotIn(("release", "edit", "v3.0.5", "--repo", "blowhorn-ai/blowhorn-site", "--draft=false"), self.calls)

    def test_a_windows_digest_mismatch_after_upload_stops_before_publishing(self):
        self.sizes[EXE] = (1, "0" * 64)
        with self.assertRaises(attach_dmg.AttachError):
            self.attach(windows_dir=self.win)
        self.assertNotIn(("release", "edit", "v3.0.5", "--repo", "blowhorn-ai/blowhorn-site", "--draft=false"), self.calls)


class CutWorkflowTest(unittest.TestCase):
    def test_cut_builds_windows_in_parallel_and_publishes_mac_when_it_fails(self):
        text = (ROOT / ".github" / "workflows" / "cut-desktop-release.yml").read_text()
        self.assertIn("uses: ./.github/workflows/build-windows.yml", text)
        self.assertIn("needs: [prepare, build, windows]", text)
        self.assertIn("needs.build.result == 'success'", text)
        self.assertIn("--windows-dir dist/windows", text)
        windows_job = text.split("\n  windows:\n", 1)[1].split("\n  publish:\n", 1)[0]
        self.assertIn("needs: prepare", windows_job)
        self.assertNotIn("BLOWHORN_RELEASE_TOKEN", windows_job)
        self.assertNotIn("secrets: inherit", windows_job)

    def test_build_windows_can_be_called_and_still_dispatched(self):
        text = (ROOT / ".github" / "workflows" / "build-windows.yml").read_text()
        self.assertIn("  workflow_dispatch:\n", text)
        self.assertIn("  workflow_call:\n", text)
        self.assertIn("environment: windows-preview-signing", text)


if __name__ == "__main__":
    unittest.main()
