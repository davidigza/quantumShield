from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from worksheet import INPUTS, check, create


class WorksheetTests(unittest.TestCase):
    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        for name in INPUTS:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"private signing details")
        (self.root / "worksheet.md").write_bytes(b"Untested")
        self.output = self.root / "reports"
        self.path = create(self.root, self.output)

    def test_private_separate_runs(self):
        self.assertNotIn(b"private signing details", self.path.read_bytes())
        self.assertEqual(self.path.stat().st_mode & 0o077, 0)
        with self.path.open("ab") as report:
            report.write(b"manual notes")
        saved = self.path.read_bytes()
        check(self.root, self.path)
        self.assertNotEqual(create(self.root, self.output), self.path)
        self.assertEqual(self.path.read_bytes(), saved)

    def test_changed_inputs(self):
        for name in INPUTS:
            with self.subTest(name=name):
                path = self.root / name
                original = path.read_bytes()
                path.write_bytes(b"new")
                with self.assertRaisesRegex(ValueError, "mismatch"):
                    check(self.root, self.path)
                path.write_bytes(original)

    def test_unreviewed_membership(self):
        (self.root / "Sources/Extra.swift").touch()
        with self.assertRaisesRegex(ValueError, "membership"):
            create(self.root, self.output)

    def test_link(self):
        path = self.root / INPUTS[0]
        path.rename(self.root / "original")
        path.symlink_to(self.root / "original")
        with self.assertRaisesRegex(ValueError, "link"):
            check(self.root, self.path)


if __name__ == "__main__":
    unittest.main()
