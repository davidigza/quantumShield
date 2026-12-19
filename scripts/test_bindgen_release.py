"""Offline plumbing tests with inert synthetic release members."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

from bindgen_release import PINS, VERSION, checked_binary, check_observation, main


class BindgenRelease(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.archive = self.root / "fixture.tar.gz"
        self.target = "aarch64-apple-darwin"
        self.cli = b"inert fixture"
        self.digest = sha256(self.cli).hexdigest()
        self.enterContext(patch.dict(PINS))
        self.pack()

    def pack(self, count=1, link=False):
        with tarfile.open(self.archive, "w:gz") as archive:
            for _ in range(count):
                info = tarfile.TarInfo(f"wasm-bindgen-{VERSION}-{self.target}/wasm-bindgen")
                if link:
                    info.type = tarfile.SYMTYPE
                    info.linkname = "other"
                    archive.addfile(info)
                else:
                    info.size = len(self.cli)
                    archive.addfile(info, BytesIO(self.cli))
        PINS[self.target] = (sha256(self.archive.read_bytes()).hexdigest(), self.digest)

    def test_hashes(self):
        self.assertEqual(checked_binary(self.archive, self.target), self.cli)
        PINS[self.target] = (PINS[self.target][0], "0"*64)
        with self.assertRaisesRegex(ValueError, "executable"):
            checked_binary(self.archive, self.target)
        self.archive.write_bytes(b"bad")
        with self.assertRaisesRegex(ValueError, "archive"):
            checked_binary(self.archive, self.target)

    def test_member(self):
        for count, link in ((0, False), (2, False), (1, True)):
            self.pack(count, link)
            with self.assertRaisesRegex(ValueError, "regular"):
                checked_binary(self.archive, self.target)

    def test_observed_target(self):
        (self.root / "Cargo.lock").write_text(f'[[package]]\nname="wasm-bindgen"\nversion="{VERSION}"')
        report = {"wasmBindgen": [{"version": VERSION, "sha256": self.digest}]*2}
        check_observation(report, self.root, self.target)
        with self.assertRaisesRegex(ValueError, "differs"):
            check_observation(report, self.root, "x86_64-unknown-linux-musl")

    def test_stage_once(self):
        dest = self.root / "bin"
        with patch("sys.argv", ["check", self.target, str(self.archive), "--stage", str(dest)]):
            main()
            self.assertEqual((dest / "wasm-bindgen").read_bytes(), self.cli)
            with self.assertRaises(FileExistsError):
                main()


if __name__ == "__main__":
    unittest.main()
