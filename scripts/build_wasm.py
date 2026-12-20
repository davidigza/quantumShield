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


def encoded_sections(data):
    # Walk complete sections and preserve the original encoding of each header.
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


def without_names(data):
    ranges = [(start, end) for label, start, payload, end in encoded_sections(data)
              if label == "custom" and data[payload:end].startswith(b"\x04name")]
    if len(ranges) != 1:
        return None
    (start, end), = ranges
    return data[:start] + data[end:]


def main():
    crate, output, *features = sys.argv[1:]
    registry = registry_source()
    subprocess.run(["wasm-pack", "build", crate, "--target", "web", "--release", "--no-opt",
                    "--out-dir", output, "--locked", *features], env=build_env(os.environ, registry),
                   check=True)
    module, = (Path(crate) / output).glob("*_bg.wasm")
    data = module.read_bytes()
    check_portable(data, registry, Path.cwd())
    if Path(crate) == Path("crates/web") and not features:
        stripped = without_names(data)
        if stripped is None:
            raise ValueError("Expected one canonical WASM name section")
        module.write_bytes(stripped)


if __name__ == "__main__":
    main()
