"""The Windows Chrome lab's pure parts: how it reads `chrome status` and the stand-in Cloud it serves `chrome profiles`
and `chrome map` from. The lab itself runs only on the Windows runner (build-windows.yml's smoke)."""

import json
import sys
import tempfile
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent / "build-windows"))
import chrome_lab  # noqa: E402


def finished(stdout, code=0):
    return mock.Mock(returncode=code, stdout=stdout)


class ChromeStatusTest(unittest.TestCase):
    def status(self, document, code=0):
        with mock.patch.object(chrome_lab, "run", return_value=finished(json.dumps(document), code)):
            return chrome_lab.chrome_status("blowhorn.exe", {})

    def test_a_running_installed_chrome_with_a_version_and_its_profile_list_reads_true_four_times(self):
        document = {"installed": True, "version": "142.0.7444.59", "running": True, "local_state": {"state": "ok"}}
        self.assertEqual(self.status(document), (True, True, True, True))

    def test_a_stopped_chrome_reads_running_false_and_an_unknown_one_none(self):
        self.assertIs(self.status({"running": False})[2], False)
        self.assertIsNone(self.status({"running": None})[2])

    def test_a_version_that_is_not_four_numbers_and_a_failed_or_garbled_run_read_false(self):
        self.assertFalse(self.status({"version": "142"})[1])
        self.assertEqual(self.status({"installed": True}, code=1), (False, False, None, False))
        with mock.patch.object(chrome_lab, "run", return_value=finished("not json")):
            self.assertEqual(chrome_lab.chrome_status("blowhorn.exe", {}), (False, False, None, False))


class ProfileListOrderingTest(unittest.TestCase):
    """The Windows smoke's intent: `chrome status` and `chrome profiles` see the lab Chrome's Default profile. Chrome
    writes `Local State` first and lists the profile in it later, and the engine reads that early file as no list."""

    def test_the_engine_is_asked_only_once_chrome_has_listed_its_profile(self):
        with tempfile.TemporaryDirectory() as folder:
            profile = Path(folder)
            local_state = profile / "Local State"
            local_state.write_text(json.dumps({"os_crypt": {}}), encoding="utf-8")

            def chrome_writes_its_list(_seconds):
                local_state.write_text(json.dumps({"profile": {"info_cache": {"Default": {}}}}), encoding="utf-8")

            def engine(argv, env=None):
                listed = "info_cache" in local_state.read_text(encoding="utf-8")
                answers = {
                    "status": {"installed": True, "version": "142.0.7444.59", "running": True,
                               "local_state": {"state": "ok" if listed else "malformed"}},
                    "profiles": {"profiles": [{"directory": "Default"}] if listed else []},
                    "map": {"binding": {"directory": "Default"}, "pairing": {"opened": True}},
                }
                return finished(json.dumps(answers[argv[2]]))

            pipe = mock.Mock()
            pipe.call.return_value = {"result": {"targetInfos": [{"url": chrome_lab.PAIRING_PREFIX + "pair.html"}]}}
            with mock.patch.object(chrome_lab, "run", engine), mock.patch.object(chrome_lab.time, "sleep", chrome_writes_its_list):
                ok, _env = chrome_lab.chrome_commands("blowhorn.exe", profile, profile, pipe)
            self.assertTrue(ok)


class InstallRecordTest(unittest.TestCase):
    """The installer and the uninstaller write no log, so a failed run keeps the lab's record of their exit codes."""

    def test_each_line_is_kept_in_order_in_the_record_folder(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict("os.environ", {"LAB_LOG_DIR": folder}):
            chrome_lab.record(f"uninstall exit {chrome_lab.exit_code(finished('', -1))}")
            chrome_lab.record(f"install exit {chrome_lab.exit_code(None)}")
            kept = (Path(folder) / "install-record.txt").read_text(encoding="utf-8")
        self.assertEqual(kept, "uninstall exit 0xffffffff\ninstall exit no result\n")


class ProfilesCloudTest(unittest.TestCase):
    def test_it_answers_the_profile_list_with_its_query_and_nothing_else(self):
        cloud = chrome_lab.ProfilesCloud()
        try:
            with urllib.request.urlopen(f"{cloud.base}/api/profiles?orgId=x&page=0", timeout=10) as answer:
                listed = json.load(answer)
            self.assertEqual([p["name"] for p in listed["profiles"]], [chrome_lab.LAB_PROFILE])
            with self.assertRaises(urllib.error.HTTPError) as refused:
                urllib.request.urlopen(f"{cloud.base}/api/schedules", timeout=10)
            self.assertEqual(refused.exception.code, 404)
        finally:
            cloud.stop()


if __name__ == "__main__":
    unittest.main()
