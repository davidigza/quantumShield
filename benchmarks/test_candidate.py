import unittest
from candidate import check_series


class MeasurementChecks(unittest.TestCase):
    def setUp(self):
        self.manifest = {"inputs": {"Cargo.lock": "lock"}, "first": {"files": {
            "package/dist/index.js": "sdk", "package/dist/wasm/quantumshield_web.js": "glue",
            "package/dist/wasm/quantumshield_web_bg.wasm": "wasm"}}}
        self.local = {"sha256": {k: k for k in ("lock", "sdk", "glue", "wasm")},
                      "tools": {"node": "host"}, "native": {"runs": [{}]*5}, "node": {"runs": [{}]*5}}
        self.browser = {"sdk": "fixture", "host": {"node": "host"},
                        "engines": [{"engine": k} for k in ("chromium", "firefox", "webkit")],
                        "sdkSha256": "sdk", "glueSha256": "glue", "wasmSha256": "wasm"}

    def test_artifacts(self):
        check_series(self.manifest, self.local, self.browser, "fixture")
        for field in ("sdkSha256", "glueSha256", "wasmSha256", "sdk"):
            with self.subTest(field=field), self.assertRaises(ValueError):
                check_series(self.manifest, self.local, self.browser | {field: "other"}, "fixture")
        self.local["sha256"]["lock"] = "other"
        with self.assertRaises(ValueError):
            check_series(self.manifest, self.local, self.browser, "fixture")

    def test_incomplete(self):
        with self.assertRaises(ValueError):
            check_series(self.manifest, self.local, self.browser | {"engines": []}, "fixture")
        self.local["native"]["runs"].pop()
        with self.assertRaises(ValueError):
            check_series(self.manifest, self.local, self.browser, "fixture")


if __name__ == "__main__":
    unittest.main()
