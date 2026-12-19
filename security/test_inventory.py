from pathlib import Path
import tempfile
import unittest

from inventory import report, sha256, verify_archive


class InventoryTests(unittest.TestCase):
    def test_hash_rejects_modified_and_missing_archive(self):
        with tempfile.TemporaryDirectory(dir="target") as directory:
            archive = Path(directory) / "fixture.crate"
            with self.assertRaises(ValueError):
                verify_archive(archive, "0" * 64)
            archive.write_bytes(b"fixture")
            expected = sha256(archive)
            verify_archive(archive, expected)
            archive.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                verify_archive(archive, expected)

    def test_scopes_and_determinism(self):
        data = report()
        self.assertEqual(data, report())
        scopes = {p["name"]: p["scope"] for p in data["cargo"]}
        self.assertEqual(scopes["ml-kem"], "wasm-normal")
        self.assertEqual(scopes["aes-gcm"], "demo-only")
        self.assertEqual(scopes["quantumshield-acvp"], "other-locked")
        self.assertEqual(scopes["wasm-bindgen-macro"], "wasm-build")
        self.assertEqual({p["scope"] for p in data["npm"]}, {"npm-development"})
        self.assertNotIn(str(Path.cwd()), str(data))


if __name__ == "__main__":
    unittest.main()
