"""Rebuild twice, then compare the local candidate to both build manifests."""
import argparse
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile
import tomllib

from bindgen_evidence import installed_helpers, observe, validate_helpers
from sdk_policy import check_package

ROOT = Path(__file__).resolve().parents[1]
TSC = ROOT / "node_modules/.bin/tsc"
OUTPUT = ROOT / "target/sdk-reproducibility.json"
MEMBERS = {
    "package/LICENSE", "package/package.json", "package/dist/index.js", "package/dist/index.d.ts",
    "package/dist/wasm/quantumshield_web.js", "package/dist/wasm/quantumshield_web.d.ts",
    "package/dist/wasm/quantumshield_web_bg.wasm", "package/dist/wasm/quantumshield_web_bg.wasm.d.ts",
}


def run(cwd, *args, trace_helper=False, cargo_home=None):
    env = dict(os.environ, CARGO_NET_OFFLINE="true", CARGO_TARGET_DIR=str(cwd / "target"),
               npm_config_cache=str(ROOT / "target/npm-cache"), npm_config_offline="true",
               npm_config_audit="false", npm_config_fund="false")
    if cargo_home is not None:
        env["CARGO_HOME"] = str(cargo_home)
    if trace_helper:
        helpers = installed_helpers()
        env.update(RUST_LOG="wasm_pack::child=info", RUST_LOG_STYLE="never")
        result = subprocess.run(args, cwd=cwd, env=env, text=True, capture_output=True)
        if result.returncode:
            raise RuntimeError(f"WASM build failed ({result.returncode}). Check npm run wasm separately.")
        return observe(result.stderr, helpers, cwd)
    return subprocess.check_output(args, cwd=cwd, env=env, text=True).strip()


MANIFESTS = ("scripts/build_wasm.py", "LICENSE", "packages/sdk/LICENSE", "Cargo.toml", "Cargo.lock", "tsconfig.json", "package.json",
             "package-lock.json", "packages/sdk/package.json", "crates/core/Cargo.toml",
             "crates/web/Cargo.toml", "tests/acvp/Cargo.toml")
SOURCES = {"crates/core/src": ".rs", "crates/web/src": ".rs",
           "tests/acvp/src": ".rs", "packages/sdk/src": ".ts"}


def inputs(root):
    paths = list(MANIFESTS)
    for folder, suffix in SOURCES.items():
        paths.extend(p.relative_to(root).as_posix() for p in (root / folder).rglob("*" + suffix))
    return {name: sha256((root / name).read_bytes()).hexdigest() for name in sorted(paths)}


def verify_revision(root, revision, expected, *, extra=()):
    if not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", revision):
        raise ValueError("Provide a full lowercase commit ID")

    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", *args], cwd=root)

    if git("cat-file", "-t", revision).strip() != b"commit":
        raise ValueError("Expected a commit")
    tree = git("ls-tree", "-rz", revision, "--", *MANIFESTS, *SOURCES, *extra)
    actual = {}
    for record in tree.split(b"\0"):
        if not record:
            continue
        meta, name = record.decode().split("\t", 1)
        source = any(name.startswith(folder + "/") and name.endswith(ext)
                     for folder, ext in SOURCES.items())
        if name not in MANIFESTS and name not in extra and not source:
            continue
        mode, kind, oid = meta.split()
        if kind != "blob" or mode not in ("100644", "100755"):
            raise ValueError(f"Unexpected Git entry: {name}")
        actual[name] = sha256(git("cat-file", "blob", oid)).hexdigest()
    if actual != expected:
        raise ValueError("Selected inputs differ from the requested Git revision")


def describe(package):
    files = {}
    with tarfile.open(package, "r:gz") as archive:
        for member in archive:
            if (not member.isfile() or member.name not in MEMBERS or member.name in files
                    or member.size > 4 * 1024 * 1024):
                raise ValueError(f"Unexpected member {member.name}")
            files[member.name] = sha256(archive.extractfile(member).read()).hexdigest()
    if files.keys() != MEMBERS:
        raise ValueError("Missing SDK files")
    return {"tgz": sha256(package.read_bytes()).hexdigest(), "files": files}


def fresh_registry(home, destination, lockfile):
    # Copy only public index entries and locked archives, never credentials or source trees.
    registry = home / "registry"
    indexes = list((registry / "index").glob("index.crates.io-*"))
    if len(indexes) != 1 or indexes[0].is_symlink():
        raise ValueError("Expected one crates.io sparse registry")
    index, = indexes
    destination.mkdir()
    new_registry = destination / "registry"
    new_index = new_registry / "index" / index.name
    new_index.mkdir(parents=True)
    shutil.copyfile(index / "config.json", new_index / "config.json")
    cache = new_registry / "cache" / index.name
    cache.mkdir(parents=True)
    for package in tomllib.loads(lockfile.read_text())["package"]:
        if "source" not in package:
            continue
        name, version = package["name"], package["version"]
        if (package["source"] != "registry+https://github.com/rust-lang/crates.io-index"
                or not re.fullmatch("[a-z0-9_-]+", name)
                or not re.fullmatch("[0-9][a-zA-Z0-9.+-]*", version)):
            raise ValueError("Review unsupported Cargo registry entry")
        prefix = (str(len(name)) if len(name) <= 2 else "3/" + name[0] if len(name) == 3
                  else name[:2] + "/" + name[2:4])
        entry = Path(".cache") / prefix / name
        (new_index / entry).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(index / entry, new_index / entry)
        filename = f"{name}-{version}.crate"
        data = (registry / "cache" / index.name / filename).read_bytes()
        if sha256(data).hexdigest() != package["checksum"]:
            raise ValueError(f"Cargo archive mismatch for {name}")
        (cache / filename).write_bytes(data)


def build(path, expected, cargo_home=None):
    path.mkdir()
    for name in expected:
        (path / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, path / name)
    if inputs(path) != expected:
        raise ValueError("Source changed during copy")
    check_package(path)
    helper = run(path, "npm", "run", "wasm", trace_helper=True, cargo_home=cargo_home)
    run(path, TSC, "-p", "tsconfig.json")
    pack, = json.loads(run(path, "npm", "pack", "./packages/sdk", "--offline",
                           "--ignore-scripts", "--json"))
    return describe(path / pack["filename"]), helper


def verify(report, candidate, root):
    validate_helpers(report, root)
    if report["first"] != report["second"]:
        raise ValueError("Builds differ")
    if report["inputs"] != inputs(root):
        raise ValueError("Stale source manifest")
    if report["first"] != describe(candidate):
        raise ValueError("Candidate does not match the two rebuilds")
    for name, digest in report["first"]["files"].items():
        local = root / "packages/sdk" / name.removeprefix("package/")
        if sha256(local.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Stale local artifact: {name}")


# Diagnostic reference for the reviewed RC2 archive. Only the full digest can pass.
RC2_TGZ = "4fa318bb6a37b22ce1f5f99cfb210e8b5e0a4f88e6c000d3bae4875c9f38a079"
RC2_TAR = "fd972ef8d0bc7b8c0209f6b94d10e44a5576a6dde1f254301127caefbc71a28b"
RC2_FILES = {
    "package/LICENSE": "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
    "package/dist/index.d.ts": "30817e98ac1004eacfc11f034761404c9680416a7c942b0463d411d08a94e130",
    "package/dist/index.js": "95f5ad695689a08407b8ce225b3632b673f19de2457596c572b13e4787bc076c",
    "package/dist/wasm/quantumshield_web.d.ts": "ba6662b68d3c45f05d8ffd3cbf46a5942825a234f989efe13ba37702666c775c",
    "package/dist/wasm/quantumshield_web.js": "e24d944565544cd5ad8684e515169533cbeceafc13f95e81873815afae3ca1b5",
    "package/dist/wasm/quantumshield_web_bg.wasm": "5215b1da8083306ab44b9d3c1b3cae67bebaa436b2f928976d5a81cb0645e2fb",
    "package/dist/wasm/quantumshield_web_bg.wasm.d.ts": "9f810a26112551fc32f60319ada5989c35dace0e7b60518371d041161ddad2a5",
    "package/package.json": "2942f1259f6bdc162442c246d82bc36ceecfe53c179c20fe75f391cf410c86eb"
}


def mismatch_layer(candidate, files, reference, tar_digest):
    if set(reference) != MEMBERS or set(files) != MEMBERS:
        raise ValueError("Incomplete member comparison")
    changed = [name for name in sorted(MEMBERS) if files[name] != reference[name]]
    if changed:
        return "changed members: " + ", ".join(changed)
    with gzip.open(candidate, "rb") as stream:
        raw = stream.read(1024 * 1024 + 1)
    if len(raw) > 1024 * 1024:
        return "matching members, oversized TAR"
    if sha256(raw).hexdigest() != tar_digest:
        return "matching members, different TAR layout or metadata"
    return "identical TAR, different gzip encoding"


RC2_RAW = {
    "code": "6911966f14cef3acdb652f0659fa3c82664d4e095c3fd7f639464de6c4a78f7b",
    "data": "24f0dc8e5b030d5fd4dba623b72c494da93c1fc2e094518f76d01a8ba9cee3b8",
    "custom": "9c6cae5b08c636bc334768690ac2fff5695e3cd0b5d51c997b34a3d1c90a1541",
    "other": "573470dba5a2d64f48099c649abad3a64517849eaff1428a4f55da5f3f882e97",
}
WASM_MEMBER = "package/dist/wasm/quantumshield_web_bg.wasm"
RC2_SECTIONS = {
    "code": "53900793e8f62484ecb275cd16e5989cd88a99ee34c65fd9079d52d2be118c64",
    "data": "24f0dc8e5b030d5fd4dba623b72c494da93c1fc2e094518f76d01a8ba9cee3b8",
    "custom": "e82c59163b89c96640e42ae4b89f6dbcc58692afb1e7fa5ac41f3ef452917e48",
    "other": "357739f2478f35305721126e1dc47d155f89844f4d763c09e9a9557fbe3d4b4b"
}


def encoded_sections(data):
    # Diagnostic framing only. Include the encoded section headers in each group.
    if not data.startswith(b"\0asm\x01\0\0\0"):
        raise ValueError("Invalid WASM header")
    pos = 8
    while pos < len(data):
        start = pos
        label = {0: "custom", 10: "code", 11: "data"}.get(data[pos], "other")
        pos += 1
        size = 0
        for shift in range(0, 35, 7):
            if pos == len(data) or (shift == 28 and data[pos] > 15):
                raise ValueError("Invalid WASM section size")
            byte = data[pos]
            pos += 1
            size |= (byte & 127) << shift
            if byte < 128:
                break
        payload = pos
        pos += size
        if pos > len(data):
            raise ValueError("Truncated WASM section")
        yield label, start, payload, pos


def section_hashes(data):
    groups = {name: sha256() for name in ("code", "data", "custom", "other")}
    for label, start, _, end in encoded_sections(data):
        groups[label].update(data[start:end])
    return {name: h.hexdigest() for name, h in groups.items()}


# Generated independently with the reviewed wasm-bindgen --remove-name-section.
RC2_NO_NAMES = "eb224d07d5fee0a34b0b85f4be13bfc48121849945f26dfaf3ab1e60b2f5975e"


def without_names_digest(data):
    # Compare only a single canonical name section. Preserve every other byte,
    # including ordering, producers, target features and unknown custom sections.
    ranges = [(start, end) for label, start, payload, end in encoded_sections(data)
              if label == "custom" and data[payload:end].startswith(b"\x04name")]
    if len(ranges) != 1:
        return None
    (start, end), = ranges
    return sha256(data[:start] + data[end:]).hexdigest()


def wasm_detail(candidate, raw):
    stage = "unavailable"
    if (isinstance(raw, list) and len(raw) == 2 and
            all(isinstance(item, dict) and item.keys() == RC2_RAW.keys() for item in raw)):
        # Both builds use the default macOS registry as the reference.
        stage = " / ".join("+".join(k for k in RC2_RAW if item[k] != RC2_RAW[k]) or "match"
                           for item in raw)
    with tarfile.open(candidate, "r:gz") as archive:
        data = archive.extractfile(WASM_MEMBER).read(4 * 1024 * 1024 + 1)
    try:
        sections = section_hashes(data)
    except ValueError:
        return f"pre-bindgen {stage}, invalid WASM framing"
    changed = [name for name, digest in sections.items() if RC2_SECTIONS[name] != digest]
    detail = f"pre-bindgen {stage}, WASM groups: " + (", ".join(changed) or "check section order")
    if changed == ["custom"]:
        match = without_names_digest(data) == RC2_NO_NAMES
        detail += ", exact match excluding name" if match else ", name-only match unconfirmed"
    return detail


def check_candidate_digest(candidate, built, expected, raw=None):
    try:
        check_digest(built["tgz"], expected)
    except ValueError:
        if expected == RC2_TGZ:
            detail = mismatch_layer(candidate, built["files"], RC2_FILES, RC2_TAR)
            if built["files"][WASM_MEMBER] != RC2_FILES[WASM_MEMBER]:
                detail += ", " + wasm_detail(candidate, raw)
            prefix = "::error::" if os.environ.get("GITHUB_ACTIONS") == "true" else ""
            print(f"{prefix}RC2 archive mismatch, {detail}", flush=True)
        raise


def check_digest(actual, expected):
    if not re.fullmatch(r"[a-f0-9]{64}", expected):
        raise ValueError("Expected a lowercase SHA-256 digest")
    if actual != expected:
        raise ValueError(f"Archive differs from reviewed digest. Built SHA-256 {actual}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true", help="Reuse local build evidence")
    parser.add_argument("--candidate", type=Path, help="Local npm archive to compare")
    parser.add_argument("--revision", help="Compare selected inputs with a full Git commit ID")
    parser.add_argument("--expected-sha256", help="Compare the complete archive to a reviewed digest")
    args = parser.parse_args()
    if (args.verify_only or args.revision is not None or args.expected_sha256 is not None) and not args.candidate:
        parser.error("Verification options require --candidate")
    check_package(ROOT)
    if args.verify_only:
        report = json.loads(OUTPUT.read_text())
    else:
        OUTPUT.parent.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=OUTPUT.parent, prefix="sdk-repro-") as directory:
            root = Path(directory)
            tools = [run(root, tool, "--version") for tool in ("rustc", "cargo", "wasm-pack", TSC, "node", "npm")]
            sources = inputs(ROOT)
            first, helper_a = build(root / "a", sources)
            alternate = root / "relocated cargo"
            fresh_registry(Path(os.environ.get("CARGO_HOME") or Path.home() / ".cargo"),
                           alternate, ROOT / "Cargo.lock")
            second, helper_b = build(root / "b", sources, alternate)
            if not list((alternate / "registry/src").glob("*/js-sys-*/Cargo.toml")):
                raise ValueError("Second build did not unpack the alternate registry")
            report = {"tools": tools, "inputs": sources, "first": first, "second": second,
                      "wasmBindgen": [helper_a, helper_b], "relocatedRegistry": True}
            validate_helpers(report, ROOT)
            if sources != inputs(ROOT):
                raise SystemExit("Source changed during verification")
            if first != second:
                raise SystemExit("Builds differ. Previous build evidence preserved.")
            module = "target/wasm32-unknown-unknown/release/quantumshield_web.wasm"
            report["preBindgenSections"] = [section_hashes((root / d / module).read_bytes())
                                            for d in ("a", "b")]
    if args.candidate:
        verify(report, args.candidate, ROOT)
        if args.expected_sha256 is not None:
            check_candidate_digest(args.candidate, report["first"], args.expected_sha256,
                                   report.get("preBindgenSections"))
            print("Matched reviewed archive SHA-256", args.expected_sha256)
        if args.revision is not None:
            verify_revision(ROOT, args.revision, report["inputs"])
            print("Selected build inputs match Git revision", args.revision)
        print("Verified local candidate", args.candidate)
    if not args.verify_only:
        with tempfile.TemporaryDirectory(dir=OUTPUT.parent) as tmp:
            staged = Path(tmp) / "manifest.json"
            staged.write_text(json.dumps(report, sort_keys=True, indent=2) + "\n")
            staged.replace(OUTPUT)
    print(report["tools"])
    print("Both builds used wasm-bindgen", report["wasmBindgen"][0])
    print(len(report["first"]["files"]), "identical members, identical archive", report["first"]["tgz"])


if __name__ == "__main__":
    main()
