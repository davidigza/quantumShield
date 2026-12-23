"""Offline gate ordering and failure behavior without SDK or network access."""
import subprocess
import unittest
from unittest.mock import patch

from replay import ARCHIVE, CHECKS, PIN, ROOT, replay


class ReplayTests(unittest.TestCase):
    def setUp(self):
        self.before = {ARCHIVE: PIN, "report": "original"}
        self.snapshot = self.enterContext(patch("replay.snapshot", return_value=self.before))
        self.run = self.enterContext(patch("replay.subprocess.run"))
        self.enterContext(patch("builtins.print"))

    def test_cached_inputs_and_consumers(self):
        replay()
        self.assertEqual(self.snapshot.call_count, 2)
        self.assertEqual([call.args[0] for call in self.run.call_args_list], list(CHECKS))
        for call in self.run.call_args_list:
            self.assertTrue(call.kwargs["check"])
            self.assertEqual(call.kwargs["cwd"], ROOT)
            self.assertEqual(call.kwargs["env"]["CARGO_NET_OFFLINE"], "true")
            self.assertEqual(call.kwargs["env"]["npm_config_offline"], "true")
        for script in ("scripts/diagnostic.py", "security/review_bundle.py", "security/cbom.py"):
            command, = (cmd for cmd in CHECKS if script in cmd)
            self.assertIn("--check", command)
        package, = (cmd for cmd in CHECKS if "test:package" in cmd)
        self.assertIn("--candidate-dir=dist", package)
        self.assertIn("--browser", package)

    def test_wrong_archive_never_runs(self):
        self.snapshot.return_value = {ARCHIVE: "wrong"}
        with self.assertRaisesRegex(ValueError, "archive"):
            replay()
        self.run.assert_not_called()

    def test_stops_on_first_failed_command(self):
        self.run.side_effect = [None, subprocess.CalledProcessError(1, CHECKS[1])]
        with self.assertRaises(subprocess.CalledProcessError):
            replay()
        self.assertEqual(self.run.call_count, 2)

    def test_drift_rejects_successful_commands(self):
        self.snapshot.side_effect = [self.before, {**self.before, "report": "changed"}]
        with self.assertRaisesRegex(ValueError, "changed"):
            replay()


if __name__ == "__main__":
    unittest.main()
