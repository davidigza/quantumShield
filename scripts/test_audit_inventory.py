"""Offline regression fixtures for the private review inventory."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from audit_inventory import SCOPE, file_digest, inventory, main


class InventoryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for name in ("source", "notes", "sdk.tgz", ".env"):
            (self.root / name).write_bytes(name.encode())
        self.enterContext(patch("audit_inventory.SCOPE", {"build": ["source"], "test": ["notes"]}))
        self.enterContext(patch("audit_inventory.PIN", sha256(b"sdk.tgz").hexdigest()))
        self.enterContext(patch("audit_inventory.MEMBERS", ()))
        self.verify = self.enterContext(patch("audit_inventory.verify"))
        self.run_check = self.enterContext(patch("audit_inventory.subprocess.run"))
        (self.root / "target").mkdir()
        self.attribution = self.root / "target/attribution-review.json"
        self.attribution.write_bytes(b"notices")
        for name in ("npm-dev", "wasm-build"):
            (self.root / "target" / (name + ".cdx.json")).write_bytes(name.encode())
        self.manifest = {"inputs": {"source": sha256(b"source").hexdigest()},
                         "first": {"files": {}}, "relocatedRegistry": True}

    def render(self, revision=None):
        return inventory(self.root, self.manifest, "sdk.tgz", revision)

    def test_explicit_scope(self):
        result = self.render()
        self.verify.assert_called_once_with(self.manifest, self.root / "sdk.tgz", self.root)
        self.assertIsNone(result["revision"])
        self.assertNotIn(".env", json.dumps(result))
        self.assertNotIn(str(self.root), json.dumps(result))
        self.assertNotIn("security/audit/TEST_EVIDENCE.md", sum(SCOPE.values(), []))

    def test_component_evidence(self):
        result = self.render()
        self.assertEqual(result["schema"], 3)
        self.assertEqual(result["sbomSha256"], {
            f"target/{name}.cdx.json": sha256(name.encode()).hexdigest()
            for name in ("npm-dev", "wasm-build")
        })
        self.assertEqual(result["attributionSha256"], sha256(b"notices").hexdigest())
        self.run_check.assert_called_with(
            [sys.executable, "-B", "security/review_bundle.py", "sdk.tgz", "--check"],
            cwd=self.root, check=True)
        self.run_check.assert_any_call(
            [sys.executable, "-B", "security/sbom.py", "--check"], cwd=self.root, check=True)
        self.run_check.side_effect = subprocess.CalledProcessError(1, "sbom")
        with self.assertRaises(subprocess.CalledProcessError):
            self.render()
        (self.root / "target/npm-dev.cdx.json").rename(self.root / "old")
        with self.assertRaisesRegex(ValueError, "npm-dev"):
            self.render()

    def test_attribution_drift(self):
        def change(command, **kwargs):
            if "security/review_bundle.py" in command:
                self.attribution.write_bytes(b"changed")

        self.run_check.side_effect = change
        with self.assertRaisesRegex(ValueError, "Attribution changed"):
            self.render()
        self.attribution.rename(self.root / "prior")
        with self.assertRaisesRegex(ValueError, "attribution-review"):
            self.render()

    def test_failed_check_preserves_inventory(self):
        manifest = self.root / "target/sdk-reproducibility.json"
        manifest.write_text(json.dumps(self.manifest))
        previous = manifest.with_name("audit-inventory.json")
        previous.write_bytes(b"prior report")
        self.run_check.side_effect = [None, subprocess.CalledProcessError(1, "attribution")]
        with patch.multiple("audit_inventory", ROOT=self.root, OUTPUT=manifest, ARCHIVE="sdk.tgz"), \
                patch.object(sys, "argv", ["audit_inventory.py"]), \
                self.assertRaises(subprocess.CalledProcessError):
            main()
        self.assertEqual(previous.read_bytes(), b"prior report")

    def test_stale(self):
        with patch.dict(self.manifest, relocatedRegistry=False), self.assertRaises(ValueError):
            self.render()
        with patch.dict(self.manifest["inputs"], extra="unknown"), self.assertRaises(ValueError):
            self.render()
        (self.root / "sdk.tgz").write_bytes(b"other")
        with self.assertRaisesRegex(ValueError, "archive"):
            self.render()

    def test_unsafe_locations(self):
        (self.root / "dir").symlink_to(self.root, target_is_directory=True)
        (self.root / "link").symlink_to(self.root / ".env")
        (self.root / "copy").hardlink_to(self.root / ".env")
        for name in ("dir/source", "link", "copy", "../source", "/source", "x\\source", "absent"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                file_digest(self.root, name)

    @patch("audit_inventory.verify_revision")
    def test_revision(self, check):
        revision = "a"*40
        result = self.render(revision)
        self.assertEqual(result["revision"], revision)
        self.assertEqual(set(check.call_args.args[2]), {"source", "notes"})
        self.assertEqual(check.call_args.kwargs, {"extra": ["notes"]})
        check.side_effect = ValueError("Selected inputs differ")
        with self.assertRaisesRegex(ValueError, "inputs differ"):
            self.render(revision)


if __name__ == "__main__":
    unittest.main()
