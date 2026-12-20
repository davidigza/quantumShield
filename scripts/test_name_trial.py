"""Compare clean RC3 builds against the pinned CLI in disposable directories."""
from hashlib import sha256
import os
from pathlib import Path
import shutil
import tempfile

from bindgen_release import PINS
from reproduce_sdk import (ROOT, RC3_FILES, RC3_TGZ, WASM_MEMBER, build,
                           fresh_registry, inputs, run)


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
    names = {Path(key).name for key in RC3_FILES if key.startswith("package/dist/wasm/")}
    if {path.name for path in stripped.iterdir()} != names:
        raise ValueError("Unexpected binding file set")
    for path in stripped.iterdir():
        if path.read_bytes() != (module.parent / path.name).read_bytes():
            raise ValueError(f"CLI output differs from SDK build: {path.name}")
    if original["files"] != RC3_FILES or original["tgz"] != RC3_TGZ:
        raise ValueError("Unexpected RC3 package")
    return original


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
        print("RC3 matches wasm-bindgen --remove-name-section in both builds", first["tgz"])


if __name__ == "__main__":
    main()
