"""Rebuild twice, then compare the local candidate to both build manifests."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
TSC = ROOT / "node_modules/.bin/tsc"
OUTPUT = ROOT / "target/sdk-reproducibility.json"
MEMBERS = {
    "package/package.json", "package/dist/index.js", "package/dist/index.d.ts",
    "package/dist/wasm/quantumshield_web.js", "package/dist/wasm/quantumshield_web.d.ts",
    "package/dist/wasm/quantumshield_web_bg.wasm", "package/dist/wasm/quantumshield_web_bg.wasm.d.ts",
}


def run(cwd, *args):
    env = dict(os.environ, CARGO_NET_OFFLINE="true", CARGO_TARGET_DIR=str(cwd / "target"),
               npm_config_cache=str(ROOT / "target/npm-cache"), npm_config_offline="true",
               npm_config_audit="false", npm_config_fund="false")
    return subprocess.check_output(args, cwd=cwd, env=env, text=True).strip()


def inputs(root):
    paths = ["Cargo.toml", "Cargo.lock", "tsconfig.json", "package.json",
             "package-lock.json", "packages/sdk/package.json"]
    for folder in ("crates/core", "crates/web", "tests/acvp"):
        paths.append(folder + "/Cargo.toml")
        paths.extend(str(p.relative_to(root)) for p in (root / folder / "src").rglob("*.rs"))
    paths.extend(str(p.relative_to(root)) for p in (root / "packages/sdk/src").rglob("*.ts"))
    return {name: sha256((root / name).read_bytes()).hexdigest() for name in sorted(paths)}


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
    run(path, "npm", "run", "wasm")
    run(path, TSC, "-p", "tsconfig.json")
    pack, = json.loads(run(path, "npm", "pack", "./packages/sdk", "--offline",
                           "--ignore-scripts", "--json"))
    return describe(path / pack["filename"])


def verify(report, candidate, root):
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true", help="Reuse local build evidence")
    parser.add_argument("--candidate", type=Path, help="Local npm archive to compare")
    args = parser.parse_args()
    if args.verify_only and not args.candidate:
        parser.error("--verify-only requires --candidate")
    if args.verify_only:
        report = json.loads(OUTPUT.read_text())
    else:
        OUTPUT.parent.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=OUTPUT.parent, prefix="sdk-repro-") as directory:
            root = Path(directory)
            tools = [run(root, tool, "--version") for tool in ("rustc", "cargo", "wasm-pack", TSC, "node", "npm")]
            sources = inputs(ROOT)
            first = build(root / "a", sources)
            second = build(root / "b", sources)
            report = {"tools": tools, "inputs": sources, "first": first, "second": second}
            if sources != inputs(ROOT):
                raise SystemExit("Source changed during verification")
            OUTPUT.write_text(json.dumps(report, sort_keys=True, indent=2) + "\n")
            if first != second:
                raise SystemExit(f"Builds differ. See {OUTPUT}")
    if args.candidate:
        verify(report, args.candidate, ROOT)
        print("Verified local candidate", args.candidate)
    print(report["tools"])
    print(len(report["first"]["files"]), "identical members, identical archive", report["first"]["tgz"])


if __name__ == "__main__":
    main()
