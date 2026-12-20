"""Offline checks for crypto inventory scope and freshness."""
from pathlib import Path
import tempfile
import unittest

from cbom import EXPORTS, MODULES, algorithms, exports, save

KEM = {("ml-kem", "0.3.8")}
AES = {("aes-gcm", "0.10.3")}


class CryptoInventory(unittest.TestCase):
    def test_artifact_roles(self):
        for scope in MODULES:
            providers = KEM | AES if scope == "demo" else KEM
            rows = algorithms(scope, EXPORTS[scope], providers)
            self.assertEqual(len(rows), 2 if scope == "demo" else 1)
            self.assertEqual(rows[0]["publicKeyBytes"], 1184)
            self.assertEqual(rows[0]["provider"]["version"], "0.3.8")
            self.assertEqual("expandedDecapsulationKeyBytes" in rows[0], scope == "test")
            if scope == "demo":
                self.assertEqual(rows[1]["keyBytes"], 32)
                self.assertEqual(rows[1]["nonceBytes"], 12)

    def test_scope_and_provider_mismatch(self):
        for scope, names, providers in [
            ("sdk", EXPORTS["demo"], KEM), ("sdk", EXPORTS["test"], KEM),
            ("sdk", EXPORTS["sdk"] | {"__unexpected"}, KEM),
            ("demo", EXPORTS["demo"], KEM), ("sdk", EXPORTS["sdk"], KEM | AES),
            ("test", EXPORTS["test"], KEM | AES),
            ("sdk", EXPORTS["sdk"], KEM | {("ml-kem", "other")}),
        ]:
            with self.subTest(scope=scope, names=names), self.assertRaises(ValueError):
                algorithms(scope, names, providers)

    def test_stale_digest_and_injected_fields(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "inventory.json"
            expected = {"sha256": "a"*64}
            with self.assertRaises(ValueError):
                save(expected, path, True)
            self.assertEqual(save(expected, path, False), save(expected, path, True))
            for stale in ({"sha256": "b"*64}, expected | {"device": "synthetic"}):
                save(stale, path, False)
                previous = path.read_bytes()
                with self.assertRaises(ValueError):
                    save(expected, path, True)
                self.assertEqual(previous, path.read_bytes())

    def test_built_module_exports(self):
        for scope, filename in MODULES.items():
            self.assertEqual(exports(Path(filename).read_bytes()), EXPORTS[scope])


if __name__ == "__main__":
    unittest.main()
