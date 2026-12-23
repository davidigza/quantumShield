"""Regression tests for the standalone record dependency check."""
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

import records_inventory as records


class RecordInventoryTests(unittest.TestCase):
    def test_repeatable_and_pinned(self):
        first = records.report()
        self.assertEqual(first, records.report())
        records.check(first, records.BASELINE)
        self.assertNotIn(str(records.ROOT), str(first))
        for field in ("version", "sha256", "license", "verifiedFiles", "defaultFeatures"):
            with self.subTest(field=field):
                item = next(p for p in first["packages"] if p["source"] == records.REGISTRY)
                original = item[field]
                item[field] = None
                with self.assertRaisesRegex(ValueError, "inventory changed"):
                    records.check(first, records.BASELINE)
                item[field] = original

    def test_reject_default_synthetic(self):
        full = records.metadata("--all-features")
        with patch.object(records, "metadata", return_value=full):
            with self.assertRaisesRegex(ValueError, "opt-in"):
                records.report()

    def test_reject_external_path(self):
        full = records.metadata("--all-features")
        next(p for p in full["packages"] if p["source"])["source"] = None
        with patch.object(records, "metadata", side_effect=[full, records.metadata()]):
            with self.assertRaisesRegex(ValueError, "dependency source"):
                records.report()

    def test_modified_installed_source(self):
        full = records.metadata("--all-features")
        package = next(p for p in full["packages"] if p["name"] == "aead")
        source = Path(package["manifest_path"]).parent
        with tempfile.TemporaryDirectory() as tmp:
            registry = Path(tmp) / "registry"
            copy = registry / "src" / source.parent.name / source.name
            archive = Path("cache") / source.parent.name / (source.name + ".crate")
            (registry / archive).parent.mkdir(parents=True)
            shutil.copyfile(source.parents[2] / archive, registry / archive)
            shutil.copytree(source, copy)
            package["manifest_path"] = str(copy / "Cargo.toml")
            library = copy / "src/lib.rs"
            original = library.read_bytes()
            library.write_bytes(bytes([original[0] ^ 1]) + original[1:])
            with patch.object(records, "metadata", side_effect=[full, records.metadata()]):
                with self.assertRaisesRegex(ValueError, "Content mismatch"):
                    records.report()

    def test_reject_wrong_checksum(self):
        with patch("inventory.sha256", return_value="0" * 64):
            with self.assertRaisesRegex(ValueError, "mismatched crate archive"):
                records.report()


if __name__ == "__main__":
    unittest.main()
