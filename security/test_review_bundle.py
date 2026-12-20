"""Private attribution review bundle contract tests without any shared build."""
from hashlib import sha256
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from review_bundle import WASM, bundle, main


class BundleTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name).resolve()
        sdk = root / "packages/sdk"
        sdk.mkdir(parents=True)
        package = {"name": "@example/sdk", "version": "1", "license": "MIT", "private": True}
        metadata = json.dumps(package).encode()
        (sdk / "package.json").write_bytes(metadata)
        (sdk / "LICENSE").write_bytes(b"License")
        (root / "LICENSE").write_bytes(b"License")
        self.candidate = root / "candidate.tgz"
        self.members = {"package/LICENSE": sha256(b"License").hexdigest(),
                        "package/package.json": sha256(metadata).hexdigest(),
                        "package/" + WASM: "a"*64}
        inputs = {"Cargo.lock": "b"*64, "package-lock.json": "c"*64}
        self.evidence = {"inputs": inputs, "first": {"tgz": "d"*64, "files": self.members}}
        output = root / "manifest.json"
        output.write_text(json.dumps(self.evidence))
        first = dict(name="z", version="1", scope="wasm-normal", source="registry")
        second = dict(name="a", version="1", scope="wasm-build", source="registry")
        self.inventory = {"sdk": "1", "sha256": {**inputs, "packages/sdk/" + WASM: "a"*64},
                          "cargo": [first, second, dict(first, scope="demo-only", name="demo")]}
        self.notices = [dict(first, notices={"LICENSE": "Original\r\n"}),
                        dict(second, notices={"COPYRIGHT": "© Test"})]

        def report(items):
            items.extend(self.notices)
            return self.inventory

        self.enterContext(patch("review_bundle.ROOT", root))
        self.enterContext(patch("review_bundle.OUTPUT", output))
        self.enterContext(patch("review_bundle.Path.cwd", return_value=root))
        self.enterContext(patch("review_bundle.report", side_effect=report))
        self.verify = self.enterContext(patch("review_bundle.verify"))

    def test_exact_identity_and_text(self):
        payload = bundle(self.candidate)
        self.verify.assert_called_with(self.evidence, self.candidate, self.candidate.parent)
        result = json.loads(payload)
        self.assertEqual(result["archiveSha256"], "d"*64)
        self.assertEqual(result["memberSha256"], self.members)
        self.assertEqual(result["licenseText"], "License")
        self.assertEqual(result["components"], self.notices[::-1])
        self.assertNotIn(str(self.candidate.parent), str(result))
        self.notices.reverse()
        self.assertEqual(payload, bundle(self.candidate))

    def test_check_is_read_only(self):
        target = self.candidate.parent / "target"
        target.mkdir()
        report = target / "attribution-review.json"
        with patch.object(sys, "argv", ["review_bundle.py", str(self.candidate), "--check"]):
            with self.assertRaisesRegex(ValueError, "Missing"):
                main()
            self.assertFalse(report.exists())
            payload = bundle(self.candidate)
            report.write_bytes(payload)
            main()
            stale = payload.replace(b"Original", b"Altered")
            self.assertNotEqual(stale, payload)
            report.write_bytes(stale)
            with self.assertRaisesRegex(ValueError, "stale"):
                main()
            self.assertEqual(report.read_bytes(), stale)

    def test_reject_drift_during_inventory(self):
        self.verify.side_effect = [None, ValueError("archive changed")]
        with self.assertRaisesRegex(ValueError, "archive changed"):
            bundle(self.candidate)

    def test_wrong_wasm_or_lock(self):
        for name in self.inventory["sha256"]:
            with self.subTest(name=name), patch.dict(self.inventory["sha256"], {name: "e"*64}):
                with self.assertRaisesRegex(ValueError, "Inventory differs"):
                    bundle(self.candidate)

    def test_incomplete_or_duplicate_coverage(self):
        first, second = self.notices
        for items in ([first], [first, first], [first, dict(second, version="2")],
                      [first, dict(second, notices={"LICENSE": " "})]):
            with self.subTest(items=items), self.assertRaises(ValueError):
                self.notices = items
                bundle(self.candidate)

    def test_different_license(self):
        (self.candidate.parent / "LICENSE").write_bytes(b"Other")
        with self.assertRaisesRegex(ValueError, "license mismatch"):
            bundle(self.candidate)


if __name__ == "__main__":
    unittest.main()
