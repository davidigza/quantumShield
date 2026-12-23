"""Offline dependency evidence for the isolated native record experiment."""
import argparse
import json
from pathlib import Path
import subprocess
import tomllib

from check_npm import enforce
from inventory import sha256, verify_archive
from verify_files import verify_files

ROOT = Path(__file__).resolve().parents[1] / "enterprise" / "records"
BASELINE = ROOT.parent / "records-inventory.json"
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"


def metadata(*flags):
    return json.loads(subprocess.check_output(
        ["cargo", "metadata", "--frozen", "--format-version", "1", *flags], cwd=ROOT))


def features(data):
    return {node["id"]: sorted(node["features"]) for node in data["resolve"]["nodes"]}


def report():
    lock = ROOT / "Cargo.lock"
    manifest = ROOT / "Cargo.toml"
    packages = tomllib.loads(lock.read_text())["package"]
    data = metadata("--all-features")
    by_key = {(p["name"], p["version"]): p for p in data["packages"]}
    enforce(len(by_key) == len(data["packages"]) == len(packages), "Ambiguous package graph")
    default = features(metadata())
    full = features(data)
    root = data["resolve"]["root"]
    enforce(data["workspace_members"] == [root] and root in default and
            "synthetic" not in default[root] and "synthetic" in full[root],
            "Expected one private root with opt-in synthetic provider")
    enforce(default.keys() <= full.keys() == {p["id"] for p in by_key.values()},
            "Unexpected feature resolution")
    components = []
    for package in sorted(packages, key=lambda p: (p["name"], p["version"])):
        key = package["name"], package["version"]
        enforce(key in by_key, f"Unexpected lock entry {key}")
        meta = by_key.pop(key)
        identity = meta["id"]
        item = dict(name=key[0], version=key[1], license=meta["license"],
                    defaultFeatures=default.get(identity), allFeatures=full[identity])
        if identity == root:
            enforce(key[0] == "quantumshield-records" and "source" not in package
                    and meta["source"] is None and meta["publish"] == []
                    and Path(meta["manifest_path"]) == manifest, "Unexpected workspace root")
            item["source"] = "workspace"
        else:
            enforce(package.get("source") == meta["source"] == REGISTRY,
                    f"Unexpected dependency source for {key}")
            directory = Path(meta["manifest_path"]).parent
            prefix = f"{key[0]}-{key[1]}"
            enforce(directory.name == prefix and directory.parent.parent.name == "src",
                    f"Unexpected cache layout for {key}")
            archive = directory.parents[2] / "cache" / directory.parent.name / (prefix + ".crate")
            verify_archive(archive, package["checksum"])
            count = verify_files(directory, archive, prefix, ignored={".cargo-ok"})
            item.update(source=REGISTRY, sha256=package["checksum"], verifiedFiles=count)
        components.append(item)
    return dict(manifestSha256=sha256(manifest), lockSha256=sha256(lock), packages=components)


def encode(data):
    return (json.dumps(data, sort_keys=True, indent=2) + "\n").encode()


def check(data, baseline):
    enforce(encode(data) == baseline.read_bytes(),
            "Record inventory changed. Review sources, features, licenses and hashes.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", action="store_true", help="Write a review copy under target")
    options = parser.parse_args()
    result = report()
    if options.candidate:
        output = ROOT.parents[1] / "target" / BASELINE.name
        output.parent.mkdir(exist_ok=True)
        output.write_bytes(encode(result))
        print(output, sha256(output))
    else:
        check(result, BASELINE)
        print("Verified record inventory", sha256(BASELINE))
