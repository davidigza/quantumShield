"""Generate deterministic dependency evidence from local locked inputs and crates.io archives."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess
import tomllib

from check_npm import enforce, inventory


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def cargo(*args):
    return subprocess.check_output(["cargo", *args, "--locked", "--offline"], text=True)


def graph(edges, demo=False):
    args = ["tree", "-p", "quantumshield-web", "--target", "wasm32-unknown-unknown",
            "--edges", edges, "--prefix", "none", "--no-dedupe", "--format", "{p}"]
    if demo:
        args += ["--features", "qs01-demo"]
    result = set()
    for line in cargo(*args).splitlines():
        name, version, *_ = line.split()
        enforce(version.startswith("v"), f"Unexpected cargo tree row for {name}")
        result.add((name, version[1:]))
    return result


def verify_archive(path, checksum):
    enforce(path.is_file() and sha256(path) == checksum,
            f"Missing or mismatched crate archive: {path.name}")


def crates():
    lock = tomllib.loads(Path("Cargo.lock").read_text())["package"]
    packages = json.loads(cargo("metadata", "--format-version", "1", "--all-features"))["packages"]
    by_id = {(p["name"], p["version"]): p for p in packages}
    enforce(len(by_id) == len(packages) == len(lock), "Unresolved or ambiguous package identity")
    scopes = {
        "wasm-normal": graph("normal,no-proc-macro"),
        "wasm-build": graph("normal,build"),
        "demo-only": graph("normal,build", demo=True),
    }
    for scope in scopes.values():
        enforce(scope <= by_id.keys(), "Unresolved tree node")
    components = []
    for package in lock:
        key = package["name"], package["version"]
        meta = by_id[key]
        scope = next((name for name, members in scopes.items() if key in members), "other-locked")
        item = dict(name=key[0], version=key[1], license=meta["license"], scope=scope)
        if "source" in package:
            source = "registry+https://github.com/rust-lang/crates.io-index"
            enforce(package["source"] == meta["source"] == source, f"Review source for {key}")
            root = Path(meta["manifest_path"]).parent
            archive = root.parents[2] / "cache" / root.parent.name / (root.name + ".crate")
            verify_archive(archive, package["checksum"])
            item.update(source=source, sha256=package["checksum"])
        else:
            enforce(meta["source"] is None and meta["publish"] == [], f"Unexpected path crate {key}")
            item["source"] = "workspace"
        components.append(item)
    return components


def report():
    lock = json.loads(Path("package-lock.json").read_text())
    inventory(lock)
    web = json.loads(Path("packages/sdk/package.json").read_text())
    for field in ("dependencies", "optionalDependencies", "peerDependencies", "bundledDependencies"):
        enforce(not web.get(field), f"Review SDK {field}")
    npm = [dict(path=path, version=p["version"], license=p["license"], integrity=p["integrity"],
                scope="npm-development") for path, p in sorted(lock["packages"].items()) if path]
    wasm = Path("packages/sdk/dist/wasm/quantumshield_web_bg.wasm")
    return {"schema": 1, "sdk": web["version"], "cargo": crates(), "npm": npm,
            "sha256": {str(p): sha256(p) for p in (Path("Cargo.lock"), Path("package-lock.json"), wasm)}}


if __name__ == "__main__":
    data = report()
    output = Path("target/security-inventory.json")
    output.parent.mkdir(exist_ok=True)
    output.write_bytes((json.dumps(data, sort_keys=True, indent=2) + "\n").encode())
    print(dict(Counter(p["scope"] for p in data["cargo"])))
    print(output, sha256(output))
