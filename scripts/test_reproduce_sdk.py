"""Regression cases for the local SDK archive comparison."""
from contextlib import redirect_stdout
import gzip
from io import BytesIO, StringIO
from hashlib import sha256
from pathlib import Path
import json
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import candidate
from bindgen_evidence import observe, validate_helpers
from sdk_policy import check_package
from reproduce_sdk import RC2_RAW, WASM_MEMBER, section_hashes, wasm_detail, without_names_digest
from reproduce_sdk import RC2_TGZ, check_candidate_digest, mismatch_layer
from reproduce_sdk import MEMBERS, check_digest, describe, fresh_registry, inputs, main, verify, verify_revision


class LocalStaging(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for folder in ("packages/sdk", "target", "dist"):
            (self.root / folder).mkdir(parents=True)
        for name in ("LICENSE", "packages/sdk/LICENSE"):
            (self.root / name).write_bytes(b"fixture")
        self.name = "quantumshield-sdk-0.1.0-rc.2.tgz"
        self.dest = self.root / "dist" / self.name
        self.report = self.root / "target/sdk-reproducibility.json"
        self.report.write_bytes(b"prior evidence")
        (self.root / "packages/sdk/package.json").write_text(json.dumps({
            "name": "@quantumshield/sdk", "private": True,
            "license": "Apache-2.0", "version": "0.1.0-rc.2"}))
        self.enterContext(patch.object(candidate, "ROOT", self.root))
        self.enterContext(patch.object(candidate, "run", self.pack))
        self.verify = self.enterContext(patch("candidate.subprocess.run"))

    def pack(self, cwd, *args):
        (cwd / self.name).write_bytes(b"trial")
        return json.dumps([{"filename": self.name}])

    def test_wrong_bytes_empty_dist(self):
        with self.assertRaisesRegex(ValueError, "Archive differs"):
            candidate.main()
        self.assertFalse(self.dest.exists())
        self.verify.assert_not_called()
        self.assertEqual(self.report.read_bytes(), b"prior evidence")

    def test_rc3_is_pinned_separately(self):
        manifest = self.root / "packages/sdk/package.json"
        manifest.write_text(manifest.read_text().replace("rc.2", "rc.3"))
        self.name = self.name.replace("rc.2", "rc.3")
        expected = sha256(b"trial").hexdigest()
        with patch.object(candidate, "RC2_TGZ", expected), self.assertRaisesRegex(ValueError, "Archive differs"):
            candidate.main()
        self.verify.assert_not_called()
        with patch.object(candidate, "RC3_TGZ", expected), redirect_stdout(StringIO()):
            candidate.main()
        self.assertEqual(self.verify.call_args.args[0][-2:], ["--expected-sha256", expected])
        self.assertEqual((self.root / "dist" / self.name).read_bytes(), b"trial")

    def test_unreviewed_version(self):
        manifest = self.root / "packages/sdk/package.json"
        manifest.write_text(manifest.read_text().replace("rc.2", "rc.99"))
        self.name = self.name.replace("rc.2", "rc.99")
        with self.assertRaisesRegex(ValueError, "Review the new candidate"):
            candidate.main()
        self.verify.assert_not_called()

    def test_conflict_precedes_verification(self):
        self.dest.write_bytes(b"existing")
        with self.assertRaisesRegex(ValueError, "Existing archive"):
            candidate.main()
        self.verify.assert_not_called()
        self.assertEqual(self.dest.read_bytes(), b"existing")

    def test_existing_link_to_matching_bytes(self):
        target = self.root / "other"
        target.write_bytes(b"trial")
        self.dest.symlink_to(target)
        with self.assertRaisesRegex(ValueError, "unsafe"):
            candidate.main()
        self.verify.assert_not_called()
        self.assertTrue(self.dest.is_symlink())

    def test_filename_matches_version(self):
        self.name = "quantumshield-sdk-0.1.0.tgz"
        with self.assertRaisesRegex(ValueError, "archive name"):
            candidate.main()
        self.verify.assert_not_called()

    def test_changed_after_check(self):
        def change(command, **kwargs):
            command[command.index("--candidate") + 1].write_bytes(b"changed")
        self.verify.side_effect = change
        with patch.object(candidate, "RC2_TGZ", sha256(b"trial").hexdigest()), \
                self.assertRaisesRegex(ValueError, "changed during"):
            candidate.main()
        self.assertFalse(self.dest.exists())

    def test_match_and_repeat(self):
        with patch.object(candidate, "RC2_TGZ", sha256(b"trial").hexdigest()), redirect_stdout(StringIO()):
            candidate.main()
            inode = self.dest.stat().st_ino
            candidate.main()
        self.assertEqual(self.verify.call_count, 2)
        self.assertEqual(self.verify.call_args.args[0][-2:],
                         ["--expected-sha256", sha256(b"trial").hexdigest()])
        self.assertEqual(self.dest.stat().st_ino, inode)
        self.assertEqual(self.dest.read_bytes(), b"trial")


class RegistryChecks(unittest.TestCase):
    def test_selective_fresh_registry(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            index = Path("registry/index/index.crates.io-example")
            entry = index / ".cache/3/k/kem"
            archive = Path("registry/cache/index.crates.io-example/kem-1.0.0.crate")
            (root / entry).parent.mkdir(parents=True)
            (root / archive).parent.mkdir(parents=True)
            (root / "credentials.toml").write_text("excluded")
            (root / index / "config.json").write_text("{}")
            (root / entry).write_bytes(b"index")
            (root / archive).write_bytes(b"archive")
            (root / archive.parent / "other.crate").touch()
            lock = root / "Cargo.lock"
            lock.write_text('[[package]]\nname="kem"\nversion="1.0.0"\n'
                            'source="registry+https://github.com/rust-lang/crates.io-index"\n'
                            'checksum="' + sha256(b"archive").hexdigest() + '"')
            dest = root / "fresh"
            fresh_registry(root, dest, lock)
            self.assertEqual({p.relative_to(dest) for p in dest.rglob("*") if p.is_file()},
                             {index / "config.json", archive, entry})
            (root / archive).write_bytes(b"altered")
            with self.assertRaisesRegex(ValueError, "archive mismatch"):
                fresh_registry(root, root / "bad", lock)

    def test_failed_comparison_preserves_evidence(self):
        with tempfile.TemporaryDirectory() as tmp:
            saved = Path(tmp) / "manifest.json"
            saved.write_bytes(b"previous")
            def fake_build(path, expected, cargo_home=None):
                if cargo_home:
                    manifest = cargo_home / "registry/src/index/js-sys-example/Cargo.toml"
                    manifest.parent.mkdir(parents=True)
                    manifest.touch()
                return {"tgz": path.name}, {}
            with patch("reproduce_sdk.OUTPUT", saved), patch("sys.argv", ["reproduce_sdk"]), \
                    patch("reproduce_sdk.run"), patch("reproduce_sdk.build", fake_build), \
                    patch("reproduce_sdk.fresh_registry"), patch("reproduce_sdk.validate_helpers"):
                with self.assertRaisesRegex(SystemExit, "Builds differ"):
                    main()
            self.assertEqual(saved.read_bytes(), b"previous")


class RevisionChecks(unittest.TestCase):
    @patch("reproduce_sdk.subprocess.check_output")
    def test_explicit_review_paths(self, git):
        tree = f"100644 blob {'a'*40}\ttests/worker.mjs\0".encode()
        digest = sha256(b"worker").hexdigest()
        git.side_effect = [b"commit", tree, b"worker"]
        verify_revision(Path("."), "1"*40, {"tests/worker.mjs": digest}, extra=["tests/worker.mjs"])
        self.assertIn("tests/worker.mjs", git.call_args_list[1].args[0])
        git.side_effect = [b"commit", tree, b"changed"]
        with self.assertRaisesRegex(ValueError, "inputs differ"):
            verify_revision(Path("."), "1"*40, {"tests/worker.mjs": digest}, extra=["tests/worker.mjs"])

    @patch("reproduce_sdk.subprocess.check_output")
    def test_exact_revision_and_drift(self, git):
        path = "crates/core/src/kem.rs"
        tree = f"100644 blob {'a'*40}\t{path}\0".encode()
        digest = sha256(b"source").hexdigest()
        expected = {path: digest}
        for manifest in (expected, {}, {**expected, "packages/sdk/src/new.ts": digest},
                         {path: "0" * 64}):
            git.side_effect = [b"commit\n", tree, b"source"]
            if manifest == expected:
                verify_revision(Path("."), "1"*40, manifest)
            else:
                with self.assertRaisesRegex(ValueError, "inputs differ"):
                    verify_revision(Path("."), "1"*40, manifest)

    @patch("reproduce_sdk.subprocess.check_output")
    def test_object_types(self, git):
        with self.assertRaisesRegex(ValueError, "full lowercase"):
            verify_revision(Path("."), "main", {})
        git.assert_not_called()
        git.side_effect = [b"tree\n"]
        with self.assertRaisesRegex(ValueError, "Expected a commit"):
            verify_revision(Path("."), "1"*40, {})
        git.side_effect = [b"commit\n", b"120000 blob abc\tCargo.toml\0"]
        with self.assertRaisesRegex(ValueError, "Unexpected Git entry"):
            verify_revision(Path("."), "1"*40, {})


class WasmDiagnostics(unittest.TestCase):
    header = b"\0asm\x01\0\0\0"

    def test_grouping_and_encoded_length(self):
        for kind, group in ((0, "custom"), (10, "code"), (11, "data"), (1, "other")):
            section = bytes([kind, 128, 1]) + bytes(128)
            groups = section_hashes(self.header + section)
            self.assertEqual(groups[group], sha256(section).hexdigest())
            self.assertEqual(sum(v == sha256(b"").hexdigest() for v in groups.values()), 3)

    def test_names_comparison_preserves_other_sections(self):
        names = b"\x00\x05\x04name"
        unknown = b"\x00\x06\x05names"
        code = b"\x0a\x01\x00"
        data = self.header + code + names + unknown
        expected = sha256(self.header + code + unknown).hexdigest()
        self.assertEqual(without_names_digest(data), expected)
        self.assertNotEqual(without_names_digest(self.header + unknown + names + code), expected)
        self.assertNotEqual(without_names_digest(data + unknown), expected)
        self.assertIsNone(without_names_digest(data + names))
        self.assertIsNone(without_names_digest(self.header + unknown))
        with self.assertRaises(ValueError):
            without_names_digest(data[:-1])

    @patch.dict("os.environ", GITHUB_ACTIONS="true")
    def test_name_only_change_still_fails_full_pin(self):
        with tempfile.TemporaryDirectory() as tmp:
            candidate = Path(tmp) / "sdk.tgz"
            with tarfile.open(candidate, "w:gz") as archive:
                for name in MEMBERS:
                    content = self.header + b"\x00\x05\x04name" if name == WASM_MEMBER else b"fixture"
                    member = tarfile.TarInfo(name)
                    member.size = len(content)
                    archive.addfile(member, BytesIO(content))
            built = describe(candidate)
            files = built["files"] | {WASM_MEMBER: "0"*64}
            output = StringIO()
            with patch("reproduce_sdk.RC2_FILES", files), \
                    patch("reproduce_sdk.RC2_NO_NAMES", sha256(self.header).hexdigest()), \
                    patch("reproduce_sdk.RC2_SECTIONS", section_hashes(self.header)), \
                    redirect_stdout(output), self.assertRaisesRegex(ValueError, "Archive differs"):
                check_candidate_digest(candidate, built, RC2_TGZ)
            self.assertIn("exact match excluding name", output.getvalue())

    def test_invalid_framing(self):
        for tail in (b"\x00", b"\x0a\x80", b"\x00\x02a", b"\x00" + bytes([128])*4 + b"\x10"):
            with self.assertRaises(ValueError):
                section_hashes(self.header + tail)
        with self.assertRaises(ValueError):
            section_hashes(b"not wasm")

    def test_fixed_labels_and_build_stages(self):
        with tempfile.TemporaryDirectory() as tmp:
            candidate = Path(tmp) / "sdk.tgz"
            content = self.header + b"\x00\x08\x07private"
            with tarfile.open(candidate, "w:gz") as archive:
                member = tarfile.TarInfo(WASM_MEMBER)
                member.size = len(content)
                archive.addfile(member, BytesIO(content))
            with patch("reproduce_sdk.RC2_SECTIONS", section_hashes(self.header)):
                relocated = RC2_RAW | {"custom": "other"}
                for raw, stage in ((None, "unavailable"), (["bad"]*2, "unavailable"),
                                   ([RC2_RAW]*2, "match / match"),
                                   ([RC2_RAW, relocated], "match / custom"),
                                   ([relocated | {"code": "other"}]*2, "code+custom / code+custom")):
                    self.assertEqual(wasm_detail(candidate, raw),
                                     f"pre-bindgen {stage}, WASM groups: custom, name-only match unconfirmed")


class CandidateChecks(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        for name in ("scripts/build_wasm.py", "LICENSE", "Cargo.toml", "Cargo.lock", "tsconfig.json", "package.json",
                     "package-lock.json", "crates/core/Cargo.toml", "crates/web/Cargo.toml",
                     "tests/acvp/Cargo.toml", "packages/sdk/src/index.ts"):
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fixture")
        for member in MEMBERS:
            path = self.root / "packages/sdk" / member.removeprefix("package/")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"fixture")
        (self.root / "Cargo.lock").write_text('[[package]]\nname="wasm-bindgen"\nversion="1.2.3"\n')
        self.helper = {"version": "1.2.3", "sha256": sha256(b"fixture").hexdigest()}
        self.candidate = self.root / "sdk.tgz"
        self.pack()
        self.report = {"wasmBindgen": [self.helper, self.helper.copy()],
                       "inputs": inputs(self.root), "first":describe(self.candidate),
                       "second":describe(self.candidate)}

    def pack(self, changed="", extra=()):
        with tarfile.open(self.candidate, "w:gz") as archive:
            for name in [*sorted(MEMBERS), *extra]:
                data = b"changed" if changed == name else b"fixture"
                member = tarfile.TarInfo(name)
                member.size = len(data)
                archive.addfile(member, BytesIO(data))

    @patch("bindgen_evidence.subprocess.check_output")
    def test_observed_generation(self, version):
        helper = self.root / "tool cache/wasm-bindgen"
        helper.parent.mkdir()
        helper.write_bytes(b"fixture")
        installed = {helper: self.helper["sha256"]}
        prefix = f'[INFO  wasm_pack::child] Running "{helper}" '
        probe = prefix + '"--version"\n'
        module = self.root / "target/wasm32-unknown-unknown/release/quantumshield_web.wasm"
        generation = prefix + f'"{module}" "--out-dir" "dist"\n'
        for trace in (probe, generation * 2, generation.replace("tool cache", "other"),
                      generation.replace("release", "debug")):
            with self.assertRaises(ValueError):
                observe(trace, installed, self.root)
        version.assert_not_called()
        version.return_value = "wasm-bindgen 1.2.3\n"
        self.assertEqual(observe(probe + generation, installed, self.root), self.helper)
        version.return_value = "wasm-bindgen 1.2.4"
        with self.assertRaisesRegex(ValueError, "Cargo.lock"):
            observe(generation, installed, self.root)
        helper.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "changed"):
            observe(generation, installed, self.root)

    def test_helper_evidence(self):
        for invalid in (None, [], [self.helper], [self.helper, self.helper | {"sha256": "0"*64}],
                        [self.helper | {"version": "2"}]*2, [self.helper | {"sha256": "x"}]*2):
            with self.subTest(records=invalid), self.assertRaisesRegex(ValueError, "evidence"):
                verify(self.report | {"wasmBindgen": invalid}, self.candidate, self.root)
        del self.report["wasmBindgen"]
        with self.assertRaisesRegex(ValueError, "evidence"):
            verify(self.report, self.candidate, self.root)
        (self.root / "Cargo.lock").write_text('package=[]')
        with self.assertRaisesRegex(ValueError, "Expected one"):
            validate_helpers({"wasmBindgen": [self.helper]*2}, self.root)

    def test_private_package_policy(self):
        manifest = self.root / "packages/sdk/package.json"
        valid = dict(name="@quantumshield/sdk", private=True, license="Apache-2.0")
        manifest.write_text(json.dumps(valid))
        check_package(self.root)
        for field, value in (("bundleDependencies", True), ("bundledDependencies", ["dep"]),
                             ("peerDependencies", {}), ("optionalDependencies", {"dep": "1"}),
                             ("dependencies", {"dep": "1"}), ("scripts", {"install": "echo test"}),
                             ("bin", "cli.js"), ("private", 1), ("license", "MIT"), ("name", "other")):
            manifest.write_text(json.dumps(valid | {field: value}))
            with self.subTest(field=field), self.assertRaises(ValueError):
                check_package(self.root)
        manifest.write_text(json.dumps(valid))
        (manifest.parent / "LICENSE").write_text("different")
        with self.assertRaisesRegex(ValueError, "license"):
            check_package(self.root)

    def test_archive_layers(self):
        files = self.report["first"]["files"]
        raw = gzip.decompress(self.candidate.read_bytes())
        digest = sha256(raw).hexdigest()
        self.candidate.write_bytes(gzip.compress(raw, compresslevel=1, mtime=0))
        self.assertIn("identical TAR", mismatch_layer(self.candidate, files, files, digest))
        self.candidate.write_bytes(gzip.compress(raw + bytes(512)))
        self.assertEqual(describe(self.candidate)["files"], files)
        self.assertIn("different TAR", mismatch_layer(self.candidate, files, files, digest))
        for name in MEMBERS:
            self.pack(changed=name)
            changed = describe(self.candidate)["files"]
            self.assertEqual(mismatch_layer(self.candidate, changed, files, digest),
                             "changed members: " + name)
        with self.assertRaises(ValueError):
            mismatch_layer(self.candidate, files, {}, digest)

    @patch.dict("os.environ", GITHUB_ACTIONS="true")
    def test_annotation_preserves_failure(self):
        out = StringIO()
        with redirect_stdout(out), self.assertRaisesRegex(ValueError, "Archive differs"):
            check_candidate_digest(self.candidate, self.report["first"], RC2_TGZ)
        self.assertTrue(out.getvalue().startswith("::error::RC2 archive mismatch, changed members:"))
        self.assertNotIn(str(self.root), out.getvalue())
        self.assertEqual(out.getvalue().count("\n"), 1)

    def test_reviewed_archive_digest(self):
        actual = self.report["first"]["tgz"]
        check_digest(actual, sha256(self.candidate.read_bytes()).hexdigest())
        for wrong in ("", "a" * 63, "A" * 64, "g" * 64, actual + "\n", "0" * 64):
            with self.subTest(wrong=wrong), self.assertRaises(ValueError):
                check_digest(actual, wrong)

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
        for name in ("package/LICENSE", "package/package.json", "package/dist/wasm/quantumshield_web_bg.wasm"):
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
