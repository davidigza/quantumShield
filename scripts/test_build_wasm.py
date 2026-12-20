"""Path remapping and output guard checks for web builds."""
from pathlib import Path
import unittest
import tempfile
from unittest.mock import patch

from build_wasm import build_env, check_portable, main


class PortableBuild(unittest.TestCase):
    def setUp(self):
        self.registry = Path("/custom/cargo home/registry/src")
        self.workspace = Path("/work/project")
        self.mapping = f"--remap-path-prefix={self.registry}=/cargo/registry/src"

    def test_flag_precedence_and_spaces(self):
        for env, flags in (({}, []), ({"RUSTFLAGS": "-C opt-level=s"}, ["-C", "opt-level=s"]),
                           ({"RUSTFLAGS": "-g", "CARGO_ENCODED_RUSTFLAGS": "-L\x1fa b"}, ["-L", "a b"])):
            result = build_env(env, self.registry)
            self.assertEqual(result["CARGO_ENCODED_RUSTFLAGS"].split("\x1f"), flags + [self.mapping])
        with self.assertRaises(ValueError):
            build_env({}, Path("/a\x1fb"))

    @patch("build_wasm.subprocess.run")
    def test_only_default_sdk_loses_debug_names(self, run):
        header = b"\0asm\x01\0\0\0"
        names = b"\0\x05\x04name"
        extra = b"\0\x06\x05other"
        with tempfile.TemporaryDirectory() as tmp:
            module = Path(tmp) / "fixture_bg.wasm"
            for crate, flags in (("crates/web", []), ("tests/acvp", []),
                                 ("crates/web", ["--features", "qs01-demo"])):
                module.write_bytes(header + names + extra)
                with patch("sys.argv", ["build_wasm", crate, tmp, *flags]):
                    main()
                expected = b"" if crate == "crates/web" and not flags else names
                self.assertEqual(module.read_bytes(), header + expected + extra)
            for sections in (extra, names * 2, names + b"\x01"):
                module.write_bytes(header + sections)
                with patch("sys.argv", ["build_wasm", "crates/web", tmp]), self.assertRaises(ValueError):
                    main()
                self.assertEqual(module.read_bytes(), header + sections)

    def test_local_paths(self):
        check_portable(b"/cargo/registry/src/index.crates.io/example/src/lib.rs", self.registry, self.workspace)
        for marker in (b"/Users/test/", b"/home/runner/", b"/custom/cargo home/registry/src/",
                       b"/work/project/", b"/tmp/", b"C:\\Users\\"):
            with self.subTest(marker=marker), self.assertRaises(ValueError):
                check_portable(b"prefix" + marker + b"src/lib.rs", self.registry, self.workspace)


if __name__ == "__main__":
    unittest.main()
