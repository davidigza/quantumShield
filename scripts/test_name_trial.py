"""Opt-in clean build comparison. Never replace candidate or verification artifacts."""
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import tempfile

from bindgen_release import PINS
from reproduce_sdk import (ROOT, RC2_FILES, RC2_NO_NAMES, WASM_MEMBER, build, describe,
                           fresh_registry, inputs, run, without_names_digest)


EXPERIMENTAL_TGZ = "abd62db2c9ffde96461ed352dc442027e08a13d7cf8967d89e1a759fd41112fe"


def trial(root, sources, cli, digest, home=None):
    original, helper = build(root, sources, home)
    if helper["sha256"] != digest or sha256(cli.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected wasm-bindgen binary")
    sdk = root / "packages/sdk"
    raw = root / "target/wasm32-unknown-unknown/release/quantumshield_web.wasm"
    stripped = root / "trial"
    run(root, cli, raw, "--out-dir", stripped, "--typescript", "--target", "web",
        "--remove-name-section")
    module = sdk / WASM_MEMBER.removeprefix("package/")
    if without_names_digest(module.read_bytes()) != RC2_NO_NAMES:
        raise ValueError("WASM differs beyond a single name section")
    names = {Path(key).name for key in RC2_FILES if key.startswith("package/dist/wasm/")}
    if {path.name for path in stripped.iterdir()} != names:
        raise ValueError("Unexpected binding file set")
    for path in stripped.iterdir():
        expected = module.parent / path.name
        if path.name != module.name and path.read_bytes() != expected.read_bytes():
            raise ValueError("Unexpected binding change")
    replacement = stripped / module.name
    if sha256(replacement.read_bytes()).hexdigest() != RC2_NO_NAMES:
        raise ValueError("CLI output differs from the name section comparison")
    # Only the disposable build has its module changed. Pack into a separate directory.
    shutil.copyfile(replacement, module)
    pack, = json.loads(run(root, "npm", "pack", "./packages/sdk", "--offline",
                           "--ignore-scripts", "--json", "--pack-destination", str(stripped)))
    artifact = describe(stripped / pack["filename"])
    if artifact["files"] != RC2_FILES | {WASM_MEMBER: RC2_NO_NAMES}:
        raise ValueError("Unexpected experimental package members")
    return original, artifact


def main():
    cli = Path(shutil.which("wasm-bindgen") or "")
    if not cli.is_absolute() or not cli.is_file():
        raise ValueError("Place the reviewed wasm-bindgen CLI on PATH")
    digest = sha256(cli.read_bytes()).hexdigest()
    if digest not in {record[1] for record in PINS.values()}:
        raise ValueError("Unreviewed wasm-bindgen CLI")
    sources = inputs(ROOT)
    with tempfile.TemporaryDirectory(dir=ROOT / "target") as tmp:
        base = Path(tmp)
        alternate = base / "alternate cargo"
        fresh_registry(Path(os.environ.get("CARGO_HOME") or Path.home() / ".cargo"),
                       alternate, ROOT / "Cargo.lock")
        first = trial(base / "default", sources, cli, digest)
        second = trial(base / "relocated", sources, cli, digest, alternate)
        if not list((alternate / "registry/src").glob("*/js-sys-*/Cargo.toml")):
            raise ValueError("Alternate registry unused")
        if first != second or inputs(ROOT) != sources:
            raise ValueError("Clean builds or inputs differ")
        if first[1]["tgz"] != EXPERIMENTAL_TGZ:
            raise ValueError("Experimental archive differs from the macOS trial")
        print("Original pair", first[0]["tgz"])
        print("Experimental pair only", first[1]["tgz"])


if __name__ == "__main__":
    main()
