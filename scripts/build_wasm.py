"""Build web artifacts with stable Rust source locations."""
import os
from pathlib import Path
import subprocess
import sys


def registry_source():
    return Path(os.environ.get("CARGO_HOME") or Path.home() / ".cargo").absolute() / "registry/src"


def build_env(env, registry):
    result = env.copy()
    flags = env.get("CARGO_ENCODED_RUSTFLAGS")
    if flags is None:
        flags = "\x1f".join(env.get("RUSTFLAGS", "").split())
    if "\x1f" in str(registry):
        raise ValueError("Invalid Cargo registry path")
    mapping = f"--remap-path-prefix={registry}=/cargo/registry/src"
    result["CARGO_ENCODED_RUSTFLAGS"] = flags + "\x1f" + mapping if flags else mapping
    return result


def check_portable(data, registry, workspace):
    markers = [b"/Users/", b"/home/", b"/private/var/", b"/tmp/", b"C:\\Users\\"]
    for path in (registry, workspace, Path.home()):
        if path.is_absolute() and path != Path(path.anchor):
            markers.append(os.fsencode(str(path) + os.sep))
    if any(marker in data for marker in markers):
        raise ValueError("Local build path in WASM output")


def main():
    crate, output, *features = sys.argv[1:]
    registry = registry_source()
    subprocess.run(["wasm-pack", "build", crate, "--target", "web", "--release", "--no-opt",
                    "--out-dir", output, "--locked", *features], env=build_env(os.environ, registry),
                   check=True)
    module, = (Path(crate) / output).glob("*_bg.wasm")
    check_portable(module.read_bytes(), registry, Path.cwd())


if __name__ == "__main__":
    main()
