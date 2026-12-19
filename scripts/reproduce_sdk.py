"""Rebuild twice with fresh local outputs and compare every npm package member."""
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


def run(cwd, *args):
    env = dict(os.environ, CARGO_NET_OFFLINE="true", CARGO_TARGET_DIR=str(cwd / "target"),
               npm_config_cache=str(ROOT / "target/npm-cache"), npm_config_offline="true",
               npm_config_audit="false", npm_config_fund="false")
    return subprocess.check_output(args, cwd=cwd, env=env, text=True).strip()


def build(path):
    path.mkdir()
    # Copy only the build inputs. Never reuse generated SDK files or Rust target trees.
    sources = ["Cargo.toml", "Cargo.lock", "tsconfig.json", "package.json",
               "packages/sdk/package.json", "packages/sdk/src/index.ts"]
    for folder in ("crates/core", "crates/web", "tests/acvp"):
        sources.append(folder + "/Cargo.toml")
        sources.extend(str(p.relative_to(ROOT)) for p in (ROOT / folder / "src").rglob("*.rs"))
    for name in sources:
        (path / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, path / name)
    run(path, "npm", "run", "wasm")
    run(path, TSC, "-p", "tsconfig.json")
    pack, = json.loads(run(path, "npm", "pack", "./packages/sdk", "--offline",
                           "--ignore-scripts", "--json"))
    package = path / pack["filename"]
    files = {}
    with tarfile.open(package, "r:gz") as archive:
        for member in archive:
            if not member.isfile() or member.name in files:
                raise ValueError(f"Unexpected member {member.name}")
            files[member.name] = sha256(archive.extractfile(member).read()).hexdigest()
    if not any(k.endswith(".wasm") for k in files):
        raise ValueError("Missing WebAssembly module")
    return {"tgz": sha256(package.read_bytes()).hexdigest(), "files": files}


def main():
    (ROOT / "target").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT / "target", prefix="sdk-repro-") as directory:
        root = Path(directory)
        tools = [run(root, tool, "--version") for tool in ("rustc", "cargo", "wasm-pack", TSC, "node", "npm")]
        first = build(root / "a")
        second = build(root / "b")
        report = {"tools": tools, "first": first, "second": second}
        output = ROOT / "target/sdk-reproducibility.json"
        output.write_text(json.dumps(report, sort_keys=True, indent=2) + "\n")
        if first != second:
            raise SystemExit(f"Builds differ. See {output}")
        print(tools)
        print(len(first["files"]), "identical members, identical archive", first["tgz"])


if __name__ == "__main__":
    main()
