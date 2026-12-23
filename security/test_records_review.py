"""Offline regression tests for the private enterprise review runner."""
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import records_review as review


class ReviewTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.stage = self.root / "stage"
        self.path = self.root / "enterprise/input"
        self.path.parent.mkdir()
        self.path.write_bytes(b"fixture")
        self.enterContext(patch.object(review, "FILES", ["enterprise/input"]))

    def test_locked_browser_metadata(self):
        entries = [dict(name=name, browserVersion="1.2") for name in
                   ("chromium-headless-shell", "firefox", "webkit")]
        expected = dict(chromium="1.2", firefox="1.2", webkit="1.2")
        self.assertEqual(review.engine_versions(entries), expected)
        for invalid in [entries[:-1], entries * 2, entries[1:] + [dict(name="chromium", browserVersion="1.2")],
                        entries[:-1] + [dict(name="webkit", browserVersion="unknown")]]:
            with self.assertRaises(ValueError):
                review.engine_versions(invalid)

    def test_rehearsal_requires_matching_observed_browsers(self):
        expected = dict(chromium="1.2", firefox="3.4", webkit="5.6")
        path = self.stage / "target/enterprise-web/engines.json"
        path.parent.mkdir(parents=True)
        with patch.object(review.subprocess, "run"), \
                patch.object(review, "describe", return_value={"browsers": expected}):
            with self.assertRaisesRegex(ValueError, "Missing"):
                review.rehearse(self.root, self.stage, None)
            for observed in [dict(expected, webkit="5.7"), dict(expected, extra="1.0"),
                             dict(chromium="1.2", firefox="3.4")]:
                path.write_bytes(review.encode(observed))
                with self.assertRaisesRegex(ValueError, "differ"):
                    review.rehearse(self.root, self.stage, None)
            path.write_bytes(review.encode(expected))
            self.assertEqual(review.rehearse(self.root, self.stage, None)["browsers"], expected)

    def test_only_selected_files(self):
        (self.root / ".env").write_bytes(b"excluded")
        result = review.snapshot(self.root, self.stage)
        self.assertEqual(result, {"enterprise/input": review.sha(b"fixture")})
        self.assertFalse((self.stage / ".env").exists())
        (self.path.parent / "extra.rs").touch()
        with self.assertRaisesRegex(ValueError, "unlisted"):
            review.snapshot(self.root)

    def test_link_and_duplicate(self):
        with patch.object(review, "FILES", review.FILES * 2), self.assertRaises(ValueError):
            review.snapshot(self.root)
        self.path.rename(self.root / "external")
        self.path.symlink_to(self.root / "external")
        with self.assertRaisesRegex(ValueError, "link"):
            review.snapshot(self.root)

    def test_failed_checks_stop_rehearsal(self):
        with patch.object(review.subprocess, "run", side_effect=subprocess.CalledProcessError(1, "step")) as run:
            with self.assertRaises(subprocess.CalledProcessError):
                review.rehearse(self.root, self.stage, None)
            self.assertEqual(run.call_count, 1)

    def test_changed_sources_in_either_tree(self):
        for path in (self.path, self.stage / "enterprise/input"):
            with patch.object(review.subprocess, "run", side_effect=lambda *a, **k: path.write_bytes(b"changed")):
                with self.assertRaisesRegex(ValueError, "changed"):
                    review.rehearse(self.root, self.stage, None)
            self.path.write_bytes(b"fixture")

    def test_commit_binding(self):
        sources = review.snapshot(self.root)
        with self.assertRaises(ValueError):
            review.verify_commit(self.root, "HEAD", sources)
        for data in [b"fixture", b"different"]:
            replies = [b"commit", b"100644 blob oid\tenterprise/input\0", data]
            with patch.object(review.subprocess, "check_output", side_effect=replies):
                if data == b"fixture":
                    review.verify_commit(self.root, "a" * 40, sources)
                else:
                    with self.assertRaisesRegex(ValueError, "differ"):
                        review.verify_commit(self.root, "a" * 40, sources)

    def test_cleanup_failure_preserves_previous_report(self):
        target = self.root / "target"
        target.mkdir()
        previous = target / "records-review.json"
        previous.write_bytes(b"previous")
        with patch.object(review, "ROOT", self.root), patch("sys.argv", ["review"]), \
                patch.object(review, "rehearse", return_value={"new": True}), \
                patch.object(review.tempfile, "TemporaryDirectory") as directory:
            directory.return_value.__enter__.return_value = self.stage
            self.stage.mkdir()
            directory.return_value.__exit__.side_effect = PermissionError("fixture")
            with self.assertRaises(PermissionError):
                review.main()
        self.assertEqual(previous.read_bytes(), b"previous")

    def test_stale_report(self):
        target = self.root / "target"
        target.mkdir()
        (target / "records-review.json").write_bytes(b"old")
        with patch.object(review, "ROOT", self.root), patch("sys.argv", ["review", "--check"]), \
                patch.object(review, "describe", return_value={"new": True}):
            with self.assertRaisesRegex(ValueError, "Stale"):
                review.main()


if __name__ == "__main__":
    unittest.main()
