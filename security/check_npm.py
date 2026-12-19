"""Review a dev-only npm lock against a local copy of the public OSV npm export."""
from base64 import b64decode
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys
import zipfile

LICENSES = {"Apache-2.0", "MIT", "BSD-3-Clause", "ISC", "MPL-2.0"}
RELEASE = re.compile(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", re.ASCII)


def enforce(condition, message):
    if not condition:
        raise ValueError(message)


def inventory(lock):
    enforce(lock["lockfileVersion"] == 3, "Review new lock format")
    packages = set()
    licenses = Counter()
    for path, spec in lock["packages"].items():
        if not path:
            continue
        name = path.split("node_modules/")[-1]
        version = spec["version"]
        enforce(spec.get("dev") is True, f"Unexpected runtime dependency {name}")
        enforce(RELEASE.fullmatch(version), f"Review non-release version {name}")
        enforce(spec.get("license") in LICENSES, f"Review license for {name}")
        url = f"https://registry.npmjs.org/{name}/-/{name.split('/')[-1]}-{version}.tgz"
        enforce(spec.get("resolved") == url, f"Unexpected artifact source for {name}")
        alg, digest = spec["integrity"].split("-", 1)
        enforce(alg == "sha512" and len(b64decode(digest, validate=True)) == 64,
                f"Invalid integrity for {name}")
        if spec.get("hasInstallScript"):
            enforce((name, version) == ("fsevents", "2.3.3") and spec.get("optional"),
                    f"Review install script for {name}")
        packages.add((name, version))
        licenses[spec["license"]] += 1
    enforce(packages, "Empty inventory")
    print(f"{len(packages)} dev packages, declared licenses {dict(licenses)}")
    return packages


def bound(text):
    # Only stable versions are installed. Any pre-release at a boundary ranks
    # below the release with that core. No comparison of two pre-releases.
    if text == "0":
        return (-1, -1, -1, False)
    core, sep, suffix = text.split("+")[0].partition("-")
    enforce(RELEASE.fullmatch(core) and (not sep or suffix), f"Unsupported bound {text}")
    return (*map(int, core.split(".")), not sep)


def affected(version, entry):
    if version in entry.get("versions", []):
        return True
    ranges = entry.get("ranges", [])
    enforce(ranges or entry.get("versions"), "Missing OSV affected versions")
    for item in ranges:
        enforce(item["type"] == "SEMVER", "Manual review required for non-SEMVER range")
        active = False
        events = item["events"]
        enforce(events and "introduced" in events[0], "Unknown OSV event order")
        previous = None
        for event in events:
            [(op, text)] = event.items()
            limit = bound(text)
            enforce(previous is None or previous <= limit, "Unsorted OSV range")
            previous = limit
            enforce(op in ("introduced", "fixed", "limit", "last_affected"), "Unknown OSV event")
            if bound(version) > limit or (bound(version) == limit and op != "last_affected"):
                active = op == "introduced"
        if active:
            return True
    return False


def scan(path, packages):
    names = {name for name, _ in packages}
    hits = set()
    matched = 0
    with path.open("rb") as source:
        print("OSV SHA256", hashlib.file_digest(source, "sha256").hexdigest())
    with zipfile.ZipFile(path) as archive:
        for record in archive.infolist():
            enforce(record.file_size <= 64 * 1024 * 1024, "Oversized advisory")
            advisory = json.loads(archive.read(record))
            if advisory.get("withdrawn"):
                continue
            for entry in advisory.get("affected", []):
                package = entry.get("package", {})
                name = package.get("name")
                if package.get("ecosystem") != "npm" or name not in names:
                    continue
                matched += 1
                for candidate, version in packages:
                    if candidate == name and affected(version, entry):
                        hits.add((name, version, advisory["id"]))
        print(f"{len(archive.filelist)} records, {matched} matching package entries")
    enforce(matched, "No matching records, verify data source")
    for hit in sorted(hits):
        print(*hit)
    enforce(not hits, "Review matching OSV advisories")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 security/check_npm.py path/to/npm/all.zip")
    scan(Path(sys.argv[1]), inventory(json.loads(Path("package-lock.json").read_text())))
