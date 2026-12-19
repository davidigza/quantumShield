"""Small offline fixtures for the npm archive and installation comparison."""
from base64 import b64encode
import hashlib
from io import BytesIO
from pathlib import Path
import tarfile
import tempfile
import unittest

from verify_npm import verify_install


class InstalledPackages(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        package = "node_modules/@scope/tool"
        self.file = self.root / package / "cli.js"
        self.file.parent.mkdir(parents=True)
        self.file.write_bytes(b"fixture")
        self.link = self.root / "node_modules/.bin/tool"
        self.link.parent.mkdir()
        self.link.symlink_to("../@scope/tool/cli.js")

        data = BytesIO()
        with tarfile.open(fileobj=data, mode="w:gz") as archive:
            member = tarfile.TarInfo("package/cli.js")
            member.size = 7
            archive.addfile(member, BytesIO(b"fixture"))
        digest = hashlib.sha512(data.getvalue()).digest()
        key = digest.hex()
        self.archive = self.root / "_cacache/content-v2/sha512" / key[:2] / key[2:4] / key[4:]
        self.archive.parent.mkdir(parents=True)
        self.archive.write_bytes(data.getvalue())
        self.packages = {
            package: {"integrity": "sha512-" + b64encode(digest).decode(), "bin": {"tool": "cli.js"}},
            "node_modules/optional": {"optional": True},
        }

    def check(self):
        return verify_install(self.root, self.packages, self.root)

    def test_absence_policy(self):
        self.assertEqual(self.check(), (1, 1, 1, 1))
        self.packages["node_modules/optional"]["optional"] = False
        with self.assertRaisesRegex(ValueError, "Missing required"):
            self.check()

    def test_same_size_change(self):
        self.file.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "Content mismatch"):
            self.check()

    def test_changed_archive(self):
        self.archive.write_bytes(b"other")
        with self.assertRaisesRegex(ValueError, "archive"):
            self.check()

    def test_extra_file(self):
        self.file.with_name("extra").touch()
        with self.assertRaisesRegex(ValueError, "Unexpected installed"):
            self.check()

    def test_extra_package(self):
        (self.root / "node_modules/unknown").mkdir()
        with self.assertRaisesRegex(ValueError, "Untracked packages"):
            self.check()

    def test_wrong_bin(self):
        self.link.unlink()
        self.link.symlink_to("../other")
        with self.assertRaisesRegex(ValueError, "Unexpected executable"):
            self.check()


if __name__ == "__main__":
    unittest.main()
