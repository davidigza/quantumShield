"""Regression cases for the local SDK archive comparison."""
from io import BytesIO
from pathlib import Path
import tarfile
import tempfile
import unittest

from reproduce_sdk import MEMBERS, describe, inputs, verify


class CandidateChecks(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        for name in ("Cargo.toml", "Cargo.lock", "tsconfig.json", "package.json",
                     "package-lock.json", "crates/core/Cargo.toml", "crates/web/Cargo.toml",
                     "tests/acvp/Cargo.toml", "packages/sdk/src/index.ts"):
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fixture")
        for member in MEMBERS:
            path = self.root / "packages/sdk" / member.removeprefix("package/")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fixture")
        self.candidate = self.root / "sdk.tgz"
        self.pack()
        self.report = {"inputs":inputs(self.root), "first":describe(self.candidate),
                       "second":describe(self.candidate)}

    def pack(self, changed="", extra=()):
        with tarfile.open(self.candidate, "w:gz") as archive:
            for name in [*sorted(MEMBERS), *extra]:
                data = b"changed" if changed == name else b"fixture"
                member = tarfile.TarInfo(name)
                member.size = len(data)
                archive.addfile(member, BytesIO(data))

    def test_exact_and_divergent(self):
        verify(self.report, self.candidate, self.root)
        self.report["second"]["tgz"] = "0"*64
        with self.assertRaisesRegex(ValueError, "Builds differ"):
            verify(self.report, self.candidate, self.root)

    def test_stale_source(self):
        (self.root / "packages/sdk/src/index.ts").write_text("new input")
        with self.assertRaisesRegex(ValueError, "Stale source"):
            verify(self.report, self.candidate, self.root)

    def test_stale_dist(self):
        (self.root / "packages/sdk/dist/index.js").write_text("new output")
        with self.assertRaisesRegex(ValueError, "Stale local artifact"):
            verify(self.report, self.candidate, self.root)

    def test_tampered_files(self):
        for name in ("package/package.json", "package/dist/wasm/quantumshield_web_bg.wasm"):
            self.pack(changed=name)
            with self.assertRaisesRegex(ValueError, "Candidate"):
                verify(self.report, self.candidate, self.root)

    def test_unexpected_and_duplicate(self):
        for name in ("package/extra", "package/dist/index.js"):
            self.pack(extra=[name])
            with self.assertRaisesRegex(ValueError, "Unexpected member"):
                verify(self.report, self.candidate, self.root)


if __name__ == "__main__":
    unittest.main()
