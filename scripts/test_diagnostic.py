"""Synthetic mobile report contracts, without asserting a real device result."""
from contextlib import redirect_stdout
from io import StringIO
from hashlib import sha256
import json
from zipfile import ZipFile, ZIP_STORED
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from diagnostic import CHECKS, WASM, check_report, stage, write_bundle


class Staging(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.assets = {"sdk/wasm/test.wasm": b"bytes", "index.html": b"test"}
        self.tree = self.root / "diagnostic"

    def test_read_only_staging(self):
        def check():
            return write_bundle(self.root, self.assets, check=True)

        with self.assertRaisesRegex(ValueError, "Missing staged"):
            check()
        self.assertEqual(list(self.root.iterdir()), [])
        output, digest = write_bundle(self.root, self.assets)
        self.assertEqual(check(), (output, digest))
        saved = self.root / "backup"
        output.rename(saved)
        with self.assertRaisesRegex(ValueError, "Missing staged"):
            check()
        self.assertFalse(output.exists())
        saved.rename(output)
        self.tree.rename(saved)
        with self.assertRaisesRegex(ValueError, "Missing staged"):
            check()
        self.assertFalse(self.tree.exists())
        saved.rename(self.tree)
        output.write_bytes(b"stale")
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            check()
        self.assertEqual(output.read_bytes(), b"stale")

    def test_repeat_and_exact_members(self):
        output, digest = write_bundle(self.root, self.assets)
        self.assertEqual(sha256(output.read_bytes()).hexdigest(), digest)
        self.assertEqual(write_bundle(self.root, self.assets), (output, digest))
        with tempfile.TemporaryDirectory() as other:
            second, _ = write_bundle(Path(other), dict(reversed(self.assets.items())))
            self.assertEqual(second.read_bytes(), output.read_bytes())
        with ZipFile(output) as bundle:
            self.assertEqual(bundle.namelist(), sorted(self.assets))
            for info in bundle.infolist():
                self.assertEqual(info.compress_type, ZIP_STORED)
                self.assertEqual(info.date_time, (1980, 1, 1, 0, 0, 0))
                self.assertEqual(info.external_attr >> 16, 0o100644)
                self.assertEqual(bundle.read(info), self.assets[info.filename])
                self.assertEqual(bundle.read(info), (self.tree / info.filename).read_bytes())

    def test_preserve_stale_tree(self):
        self.tree.mkdir()
        extra = self.tree / "private.txt"
        extra.write_bytes(b"keep")
        with self.assertRaisesRegex(ValueError, "Unexpected or missing"):
            write_bundle(self.root, self.assets)
        self.assertEqual(extra.read_bytes(), b"keep")
        self.assertEqual(list(self.tree.iterdir()), [extra])
        self.assertFalse(list(self.root.glob("*.zip")))

    def test_conflicting_files(self):
        output, _ = write_bundle(self.root, self.assets)
        original = output.read_bytes()
        page = self.tree / "index.html"
        page.write_bytes(b"edit")
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            write_bundle(self.root, self.assets)
        self.assertEqual(page.read_bytes(), b"edit")
        self.assertEqual(output.read_bytes(), original)
        page.write_bytes(b"test")
        output.write_bytes(b"keep")
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            write_bundle(self.root, self.assets)
        self.assertEqual(output.read_bytes(), b"keep")

    def test_links(self):
        for name in ("target", "diagnostic", "sdk", "index.html", "zip", "hardlink"):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as tmp:
                target = Path(tmp) / "target"
                target.mkdir()
                output, _ = write_bundle(target, self.assets)
                tree = target / "diagnostic"
                path = {"target": target, "diagnostic": tree, "sdk": tree / "sdk",
                        "zip": output}.get(name, tree / "index.html")
                old = Path(tmp) / "original"
                path.rename(old)
                if name == "hardlink":
                    path.hardlink_to(old)
                else:
                    path.symlink_to(old, target_is_directory=old.is_dir())
                with self.assertRaises(ValueError):
                    write_bundle(target, self.assets)
                self.assertTrue(path.samefile(old))


class Reports(unittest.TestCase):
    def setUp(self):
        self.build = dict(version="0.1.0-rc.1", archiveSha256="a"*64, wasmSha256="b"*64)
        self.report = dict(self.build, passed=True, checks=[dict(name=k, passed=True) for k in CHECKS])

    def test_complete(self):
        check_report(self.report, self.build)

    def test_downloads(self):
        # Isolate report import from archive verification, covered by test_reproduce_sdk.
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            metadata = root / "packages/sdk/package.json"
            metadata.parent.mkdir(parents=True)
            metadata.write_text(json.dumps({"version": self.build["version"]}))
            manifest = root / "manifest.json"
            digest = {"tgz": self.build["archiveSha256"],
                      "files": {"package/dist/" + WASM: self.build["wasmSha256"]}}
            manifest.write_text(json.dumps({"first": digest}))
            report = root / "quantumshield.json"
            candidate = root / "candidate.tgz"
            with patch("diagnostic.ROOT", root), patch("diagnostic.OUTPUT", manifest), \
                    patch("diagnostic.verify") as verify:
                report.write_text(json.dumps(self.report, indent=2))
                output = StringIO()
                with redirect_stdout(output):
                    stage(candidate, report)
                verify.assert_called_once_with({"first": digest}, candidate, root)
                self.assertIn("Report matches the candidate", output.getvalue())

                valid = json.dumps(self.report)
                report.write_bytes(valid.encode().ljust(8192))
                with redirect_stdout(output):
                    stage(candidate, report)
                for marker in ('"version"', '"name"'):
                    ambiguous = valid.replace(marker, '"passed": false, ' + marker, 1)
                    report.write_text(ambiguous)
                    with self.assertRaisesRegex(ValueError, "Duplicate diagnostic field"):
                        stage(candidate, report)

                for failed in ("wasm", "worker"):
                    with self.subTest(failed=failed):
                        checks = [dict(name=name, passed=i < CHECKS.index(failed))
                                  for i, name in enumerate(CHECKS)]
                        report.write_text(json.dumps(dict(self.report, passed=False, checks=checks)))
                        with self.assertRaisesRegex(ValueError, "Check failed or missing: " + failed):
                            stage(candidate, report)

                report.write_bytes(b'{"checks":')
                with self.assertRaises(json.JSONDecodeError):
                    stage(candidate, report)
                report.write_bytes(json.dumps(self.report).encode().ljust(8193))
                with self.assertRaisesRegex(ValueError, "Oversized report"):
                    stage(candidate, report)

    def test_reject_device_fields_and_inconsistent_summary(self):
        for difference in (dict(device="synthetic"), dict(userAgent="synthetic"),
                           dict(passed=False)):
            with self.subTest(difference=difference), self.assertRaises(ValueError):
                check_report(self.report | difference, self.build)

    def test_wrong_candidate_or_extra_fields(self):
        for difference in (dict(version="other"), dict(archiveSha256="c"*64),
                           dict(wasmSha256="d"*64), dict(unexpected="extra"), dict(passed=1)):
            with self.assertRaises(ValueError):
                check_report(self.report | difference, self.build)

    def test_partial_or_misleading_success(self):
        checks = self.report["checks"]
        for invalid in [checks[:-1], checks[::-1], [checks[0]]*len(checks),
                        checks[:-1]+[dict(name="worker", passed=False)],
                        checks[:-1]+[dict(name="worker", passed=True, extra=True)]]:
            with self.assertRaises(ValueError):
                check_report(dict(self.report, checks=invalid), self.build)


if __name__ == "__main__":
    unittest.main()
