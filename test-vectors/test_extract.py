"""Check failure behavior without reading the network or changing the fixture."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from extract import check_fixture, load


class FixtureTests(unittest.TestCase):
    def test_detects_drift_without_rewriting(self):
        with TemporaryDirectory() as folder:
            path = Path(folder, "fixture.txt")
            path.write_bytes(b"edited")
            with self.assertRaisesRegex(ValueError, "differs"):
                check_fixture(path, b"expected")
            self.assertEqual(path.read_bytes(), b"edited")

    def test_missing_offline_input(self):
        with patch("extract.urlopen") as network, patch.object(Path, "exists", return_value=False):
            with self.assertRaises(FileNotFoundError):
                load("keyGen", "prompt", offline=True)
            network.assert_not_called()

    def test_bad_cache_digest_fails_before_parsing(self):
        with patch.object(Path, "exists", return_value=True), patch.object(Path, "read_bytes", return_value=b"{}"):
            with self.assertRaisesRegex(ValueError, "keyGen-prompt"):
                load("keyGen", "prompt", offline=True)


if __name__ == "__main__":
    unittest.main()
