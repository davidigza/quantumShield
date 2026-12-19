"""Observe the pinned wasm-pack child command on the macOS and Linux build hosts."""
from hashlib import sha256
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tomllib


def locked_version(root):
    packages = tomllib.loads((root / "Cargo.lock").read_text())["package"]
    versions = [p["version"] for p in packages if p["name"] == "wasm-bindgen"]
    if len(versions) != 1:
        raise ValueError("Expected one wasm-bindgen version in Cargo.lock")
    return versions[0]


def helper_hash(path):
    return sha256(path.read_bytes()).hexdigest()


def installed_helpers():
    home = Path.home()
    base = home / "Library/Caches" if sys.platform == "darwin" else Path(
        os.environ.get("XDG_CACHE_HOME", home / ".cache"))
    cache = Path(os.environ.get("WASM_PACK_CACHE", base / ".wasm-pack"))
    candidates = set(cache.glob("wasm-bindgen-*/wasm-bindgen"))
    executable = shutil.which("wasm-bindgen")
    if executable:
        candidates.add(Path(executable))
    return {path: helper_hash(path) for path in candidates
            if path.is_absolute() and path.is_file() and os.access(path, os.X_OK)}


def observe(trace, installed, root):
    # Only use the pre-build list for executable selection. Never execute a log string.
    commands = [s for s in trace.splitlines() if "wasm_pack::child] Running " in s
                and 'quantumshield_web.wasm" "--out-dir"' in s]
    if len(commands) != 1:
        raise ValueError("Expected exactly one wasm-bindgen generation command")
    command = commands[0].split("wasm_pack::child] Running ", 1)[1]
    module = root / "target/wasm32-unknown-unknown/release/quantumshield_web.wasm"
    matches = [p for p in installed if command.startswith(f'"{p}" "{module}" "--out-dir" ')]
    if len(matches) != 1:
        raise ValueError("Generation helper was not identified before build")
    helper, = matches
    if helper_hash(helper) != installed[helper]:
        raise ValueError("wasm-bindgen changed during build")
    version = locked_version(root)
    if subprocess.check_output([helper, "--version"], text=True).strip() != f"wasm-bindgen {version}":
        raise ValueError("wasm-bindgen CLI differs from Cargo.lock")
    return {"version": version, "sha256": installed[helper]}


def validate_helpers(report, root):
    records = report.get("wasmBindgen")
    if (not isinstance(records, list) or len(records) != 2 or records[0] != records[1]
            or not isinstance(records[0], dict) or set(records[0]) != {"version", "sha256"}
            or records[0]["version"] != locked_version(root)
            or not isinstance(records[0]["sha256"], str)
            or not re.fullmatch("[0-9a-f]{64}", records[0]["sha256"])):
        raise ValueError("Missing or inconsistent wasm-bindgen evidence")
