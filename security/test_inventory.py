from pathlib import Path
import tempfile
import tarfile
from io import BytesIO
import unittest

from inventory import notice_files, report, sha256, verify_archive
from verify_files import verify_files


class InventoryTests(unittest.TestCase):
    def test_extracted_crate_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / "sample-1"
            root.mkdir()
            archive = root.with_suffix(".crate")
            with tarfile.open(archive, "w:gz") as package:
                entry = tarfile.TarInfo("sample-1/src/lib.rs")
                entry.size = 4
                package.addfile(entry, BytesIO(b"test"))

            def verify():
                return verify_files(root, archive, root.name, ignored={".cargo-ok"})

            (root / ".cargo-ok").touch()
            source = root / "src/lib.rs"
            source.parent.mkdir()
            with self.assertRaisesRegex(ValueError, "missing file"):
                verify()
            source.write_bytes(b"test")
            self.assertEqual(verify(), 1)
            source.write_bytes(b"edit")
            with self.assertRaisesRegex(ValueError, "Content mismatch"):
                verify()
            source.write_bytes(b"test")
            (root / "build.rs").touch()
            with self.assertRaisesRegex(ValueError, "Unexpected installed"):
                verify()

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

    def test_missing_license(self):
        with tempfile.TemporaryDirectory(dir="target") as directory:
            archive = Path(directory) / "fixture.crate"
            with tarfile.open(archive, "w:gz") as package:
                entry = tarfile.TarInfo("sample-1/LICENSE-MIT")
                entry.size = 4
                package.addfile(entry, BytesIO(b"test"))
            with self.assertRaisesRegex(ValueError, "LICENSE-APACHE"):
                notice_files(archive, ("sample", "1"))

    def test_missing_supplemental_notices(self):
        for name, expected in (("rand_core", "COPYRIGHT"), ("typenum", "LICENSE"),
                               ("unicode-ident", "LICENSE-UNICODE")):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as directory:
                archive = Path(directory) / "fixture.crate"
                with tarfile.open(archive, "w:gz") as package:
                    for path in ("LICENSE-MIT", "LICENSE-APACHE"):
                        entry = tarfile.TarInfo(f"{name}-1/{path}")
                        entry.size = 4
                        package.addfile(entry, BytesIO(b"test"))
                with self.assertRaisesRegex(ValueError, f"'{expected}'"):
                    notice_files(archive, (name, "1"))

    def test_scopes_and_determinism(self):
        notices, repeat = [], []
        data = report(notices)
        self.assertEqual(data, report(repeat))
        self.assertEqual(notices, repeat)
        self.assertEqual({(p["name"], p["version"]) for p in notices},
                         {(p["name"], p["version"]) for p in data["cargo"]
                          if p["source"] != "workspace" and p["scope"].startswith("wasm-")})
        special = next(p for p in notices if p["name"] == "unicode-ident")
        self.assertIn("LICENSE-UNICODE", special["notices"])
        self.assertIn("Unicode-3.0", special["license"])
        scopes = {p["name"]: p["scope"] for p in data["cargo"]}
        self.assertEqual(scopes["ml-kem"], "wasm-normal")
        self.assertEqual(scopes["aes-gcm"], "demo-only")
        self.assertEqual(scopes["quantumshield-acvp"], "other-locked")
        self.assertEqual(scopes["wasm-bindgen-macro"], "wasm-build")
        self.assertEqual({p["scope"] for p in data["npm"]}, {"npm-development"})
        self.assertNotIn(str(Path.cwd()), str(data))


if __name__ == "__main__":
    unittest.main()
