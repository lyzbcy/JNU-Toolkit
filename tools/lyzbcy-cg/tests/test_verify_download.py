"""Check the offline CLI with synthetic files and no browser."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

CLI = Path(__file__).resolve().parents[1] / "scripts" / "cg.py"


class VerifyDownloadTests(unittest.TestCase):
    def compare(self, original, downloaded):
        result = subprocess.run(
            [sys.executable, str(CLI), "verify-download", str(original), str(downloaded)],
            capture_output=True, encoding="utf-8", timeout=10, check=False,
        )
        return result.returncode, json.loads(result.stdout)

    def test_renamed_matching_file(self):
        with TemporaryDirectory() as folder:
            original = Path(folder) / "本地定稿.zip"
            downloaded = Path(folder) / "download (1).zip"
            content = b"synthetic sample" * 90000
            original.write_bytes(content)
            downloaded.write_bytes(content)
            status, reply = self.compare(original, downloaded)
            self.assertEqual(status, 0)
            self.assertTrue(reply["data"]["match"])
            self.assertEqual(reply["data"]["local"]["bytes"], len(content))

    def test_same_basename_and_length_do_not_prove_identity(self):
        with TemporaryDirectory() as folder:
            original = Path(folder) / "sample.zip"
            incoming = Path(folder) / "incoming"
            incoming.mkdir()
            downloaded = incoming / original.name
            original.write_bytes(b"one")
            downloaded.write_bytes(b"two")
            status, reply = self.compare(original, downloaded)
            self.assertEqual(status, 1)
            self.assertFalse(reply["data"]["match"])

    def test_missing_download_is_reported(self):
        with TemporaryDirectory() as folder:
            original = Path(folder) / "sample.zip"
            original.write_bytes(b"one")
            status, reply = self.compare(original, Path(folder) / "missing.zip")
            self.assertEqual(status, 1)
            self.assertEqual(reply["error"]["code"], "file_read_failed")
