"""Component coverage checks. These do not replace validation against the full schema."""
from base64 import b64encode
import json
from pathlib import Path
import tempfile
import unittest

from inventory import graph, report, sha256
from sbom import WASM, document, documents, emit


class Components(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = report()
        cls.docs = documents(cls.data)

    def test_check_requires_exact_lists_without_repair(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            with self.assertRaisesRegex(ValueError, "Missing"):
                emit(self.data, directory, check=True)
            self.assertFalse(list(directory.iterdir()))
            emit(self.data, directory)
            emit(self.data, directory, check=True)
            for name in self.docs:
                path = directory / (name + ".cdx.json")
                original = path.read_bytes()
                changed = json.loads(original)
                changed["components"].pop()
                stale = (json.dumps(changed, sort_keys=True, indent=2) + "\n").encode()
                path.write_bytes(stale)
                with self.assertRaisesRegex(ValueError, name):
                    emit(self.data, directory, check=True)
                self.assertEqual(path.read_bytes(), stale)
                path.write_bytes(original)

    def test_build(self):
        bom = self.docs["wasm-build"]
        self.assertEqual(bom["metadata"]["component"]["hashes"][0]["content"], sha256(Path(WASM)))
        self.assertEqual({(p["name"], p["version"]) for p in bom["components"]},
                         graph("normal,build"))
        by_name = {p["name"]: p for p in bom["components"]}
        self.assertNotIn("aes-gcm", by_name)
        self.assertNotIn("quantumshield-acvp", by_name)
        self.assertNotIn("purl", by_name["quantumshield-core"])
        for name in ("quantumshield-web", "quantumshield-core"):
            self.assertEqual(by_name[name]["licenses"], [{"expression": "Apache-2.0"}])
        self.assertIn("Unicode-3.0", by_name["unicode-ident"]["licenses"][0]["expression"])
        self.assertIn("ml-kem", by_name)

    def test_locked_dev_tools(self):
        lock = json.loads(Path("package-lock.json").read_text())["packages"]
        items = self.docs["npm-dev"]["components"]
        self.assertEqual(len(items), len(lock) - 1)
        for item in items:
            spec = lock["node_modules/" + item["name"]]
            self.assertEqual(item["version"], spec["version"])
            digest = bytes.fromhex(item["hashes"][0]["content"])
            self.assertEqual("sha512-" + b64encode(digest).decode(), spec["integrity"])
            if item["name"].startswith("@"):
                self.assertTrue(item["purl"].startswith("pkg:npm/%40"))

    def test_deterministic_and_unambiguous(self):
        reverse = {**self.data, "cargo": self.data["cargo"][::-1], "npm": self.data["npm"][::-1]}
        self.assertEqual(self.docs, documents(reverse))
        with self.assertRaisesRegex(ValueError, "ambiguous"):
            document("file", "0" * 64, [self.data["npm"][0]] * 2)


if __name__ == "__main__":
    unittest.main()
