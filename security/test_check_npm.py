import unittest
from check_npm import affected, inventory


class Checks(unittest.TestCase):
    def test_bounds(self):
        entry = {"ranges": [{"type": "SEMVER", "events": [
            {"introduced": "0"}, {"fixed": "1.1.0-beta.2"},
            {"introduced": "2.3.0"}, {"last_affected": "2.4.0"},
            {"introduced": "3.0.0"}, {"limit": "4.0.0"}]}]}
        for v in ("0.0.1", "1.0.9", "2.3.0", "2.4.0", "3.2.0"):
            self.assertTrue(affected(v, entry))
        for v in ("1.1.0", "2.4.1", "4.0.0"):
            self.assertFalse(affected(v, entry))

    def test_explicit_and_unknown(self):
        self.assertTrue(affected("1.0.0", {"versions": ["1.0.0"]}))
        with self.assertRaises(ValueError):
            affected("1.0.0", {"ranges": [{"type": "GIT"}]})

    def test_runtime_dependency_rejected(self):
        with self.assertRaisesRegex(ValueError, "runtime"):
            inventory({"lockfileVersion": 3, "packages": {"node_modules/foo": {"version": "1.0.0"}}})


if __name__ == "__main__":
    unittest.main()
