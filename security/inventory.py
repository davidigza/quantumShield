"""Generate deterministic dependency evidence from local locked inputs and crates.io archives."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess
import tarfile
import tomllib

from check_npm import enforce, inventory
from verify_files import verify_files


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


def notice_files(archive, identity):
    # Fail closed for new providers or naming schemes until reviewed.
    name, version = identity
    prefix = f"{name}-{version}/"
    notices = {}
    with tarfile.open(archive, "r:gz") as package:
        for member in package:
            filename = member.name.removeprefix(prefix)
            if not Path(filename).name.upper().startswith(("LICENSE", "COPYING", "NOTICE", "COPYRIGHT")):
                continue
            enforce(member.name.startswith(prefix) and member.isfile()
                    and 0 < member.size <= 1024 * 1024 and filename not in notices,
                    f"Unexpected attribution file for {name}: {filename}")
            text = package.extractfile(member).read().decode("utf-8")
            enforce(text.strip(), f"Empty license file for {name}")
            notices[filename] = text
    required = {"LICENSE-MIT", "LICENSE-APACHE"}
    extra = {"unicode-ident": "LICENSE-UNICODE", "rand_core": "COPYRIGHT",
             "typenum": "LICENSE"}
    if name in extra:
        required.add(extra[name])
    enforce(required <= notices.keys(), f"Review missing licenses for {name}: {required - notices.keys()}")
    return notices


def crates(attributions=None):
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
            count = verify_files(root, archive, f"{key[0]}-{key[1]}", ignored={".cargo-ok"})
            item.update(source=source, sha256=package["checksum"], verifiedFiles=count)
            if attributions is not None and scope in ("wasm-normal", "wasm-build"):
                files = notice_files(archive, key)
                attributions.append({**item, "notices": files})
        else:
            enforce(meta["source"] is None and meta["publish"] == [], f"Unexpected path crate {key}")
            item["source"] = "workspace"
        components.append(item)
    return components


def report(attributions=None):
    lock = json.loads(Path("package-lock.json").read_text())
    inventory(lock)
    web = json.loads(Path("packages/sdk/package.json").read_text())
    for field in ("dependencies", "optionalDependencies", "peerDependencies",
                  "bundledDependencies", "bundleDependencies", "scripts", "bin"):
        enforce(field not in web, f"Review SDK {field}")
    npm = [dict(path=path, version=p["version"], license=p["license"], integrity=p["integrity"],
                scope="npm-development") for path, p in sorted(lock["packages"].items()) if path]
    wasm = Path("packages/sdk/dist/wasm/quantumshield_web_bg.wasm")
    return {"schema": 1, "sdk": web["version"], "cargo": crates(attributions), "npm": npm,
            "sha256": {str(p): sha256(p) for p in (Path("Cargo.lock"), Path("package-lock.json"), wasm)}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cargo-only", action="store_true", help="Verify registry inputs before building")
    if parser.parse_args().cargo_only:
        checked = [item["verifiedFiles"] for item in crates() if "verifiedFiles" in item]
        print(len(checked), "registry archives and", sum(checked), "extracted files verified")
        raise SystemExit(0)

    notices = []
    data = report(notices)
    output = Path("target/security-inventory.json")
    output.parent.mkdir(exist_ok=True)
    output.write_bytes((json.dumps(data, sort_keys=True, indent=2) + "\n").encode())
    attribution = output.with_name("wasm-attributions.json")
    attribution.write_bytes((json.dumps(notices, sort_keys=True, indent=2) + "\n").encode())
    print(attribution, len(notices), "packages", sum(len(p["notices"]) for p in notices), "files",
          sha256(attribution))
    print(dict(Counter(p["scope"] for p in data["cargo"])))
    print(output, sha256(output))
