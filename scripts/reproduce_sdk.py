"""Rebuild twice, then compare the local candidate to both build manifests."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile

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


def run(cwd, *args, trace_helper=False):
    env = dict(os.environ, CARGO_NET_OFFLINE="true", CARGO_TARGET_DIR=str(cwd / "target"),
               npm_config_cache=str(ROOT / "target/npm-cache"), npm_config_offline="true",
               npm_config_audit="false", npm_config_fund="false")
    if trace_helper:
        helpers = installed_helpers()
        env.update(RUST_LOG="wasm_pack::child=info", RUST_LOG_STYLE="never")
        result = subprocess.run(args, cwd=cwd, env=env, text=True, capture_output=True)
        if result.returncode:
            raise RuntimeError(f"WASM build failed ({result.returncode}). Check npm run wasm separately.")
        return observe(result.stderr, helpers, cwd)
    return subprocess.check_output(args, cwd=cwd, env=env, text=True).strip()


MANIFESTS = ("LICENSE", "packages/sdk/LICENSE", "Cargo.toml", "Cargo.lock", "tsconfig.json", "package.json",
             "package-lock.json", "packages/sdk/package.json", "crates/core/Cargo.toml",
             "crates/web/Cargo.toml", "tests/acvp/Cargo.toml")
SOURCES = {"crates/core/src": ".rs", "crates/web/src": ".rs",
           "tests/acvp/src": ".rs", "packages/sdk/src": ".ts"}


def inputs(root):
    paths = list(MANIFESTS)
    for folder, suffix in SOURCES.items():
        paths.extend(p.relative_to(root).as_posix() for p in (root / folder).rglob("*" + suffix))
    return {name: sha256((root / name).read_bytes()).hexdigest() for name in sorted(paths)}


def verify_revision(root, revision, expected):
    if not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", revision):
        raise ValueError("Provide a full lowercase commit ID")

    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", *args], cwd=root)

    if git("cat-file", "-t", revision).strip() != b"commit":
        raise ValueError("Expected a commit")
    tree = git("ls-tree", "-rz", revision, "--", *MANIFESTS, *SOURCES)
    actual = {}
    for record in tree.split(b"\0"):
        if not record:
            continue
        meta, name = record.decode().split("\t", 1)
        if name not in MANIFESTS and not any(name.startswith(folder + "/") and name.endswith(ext)
                                             for folder, ext in SOURCES.items()):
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


def build(path, expected):
    path.mkdir()
    for name in expected:
        (path / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, path / name)
    if inputs(path) != expected:
        raise ValueError("Source changed during copy")
    check_package(path)
    helper = run(path, "npm", "run", "wasm", trace_helper=True)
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
            second, helper_b = build(root / "b", sources)
            report = {"tools": tools, "inputs": sources, "first": first, "second": second,
                      "wasmBindgen": [helper_a, helper_b]}
            validate_helpers(report, ROOT)
            if sources != inputs(ROOT):
                raise SystemExit("Source changed during verification")
            OUTPUT.write_text(json.dumps(report, sort_keys=True, indent=2) + "\n")
            if first != second:
                raise SystemExit(f"Builds differ. See {OUTPUT}")
    if args.candidate:
        verify(report, args.candidate, ROOT)
        if args.expected_sha256 is not None:
            check_digest(report["first"]["tgz"], args.expected_sha256)
            print("Matched reviewed archive SHA-256", args.expected_sha256)
        if args.revision is not None:
            verify_revision(ROOT, args.revision, report["inputs"])
            print("Selected build inputs match Git revision", args.revision)
        print("Verified local candidate", args.candidate)
    print(report["tools"])
    print("Both builds used wasm-bindgen", report["wasmBindgen"][0])
    print(len(report["first"]["files"]), "identical members, identical archive", report["first"]["tgz"])


if __name__ == "__main__":
    main()
