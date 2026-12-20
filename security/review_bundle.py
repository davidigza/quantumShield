"""Generate private attribution evidence for a verified SDK archive from the repo root."""
import argparse
from hashlib import sha256 as digest_bytes
import json
from pathlib import Path
import sys
import tempfile

from check_npm import enforce
from inventory import report, sha256

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from reproduce_sdk import OUTPUT, ROOT, verify

WASM = "dist/wasm/quantumshield_web_bg.wasm"


def components(data, notices):
    expected = [entry for entry in data["cargo"]
                if entry["source"] != "workspace" and entry["scope"].startswith("wasm-")]
    identities = {(entry["name"], entry["version"]) for entry in expected}
    enforce(expected and len(identities) == len(expected), "Missing or ambiguous crate identity")
    for item in notices:
        fields = {k: v for k, v in item.items() if k != "notices"}
        enforce(fields in expected, "Unexpected attribution identity")
        expected.remove(fields)
        files = item["notices"]
        enforce(files and all(text.strip() for text in files.values()), "Empty notice")
    enforce(not expected, "Incomplete attribution coverage")
    return sorted(notices, key=lambda item: (item["name"], item["version"]))


def bundle(candidate):
    enforce(Path.cwd() == ROOT, "Run from the repository root")
    evidence = json.loads(OUTPUT.read_bytes())
    verify(evidence, candidate, ROOT)
    digest = evidence["first"]
    notices = []
    data = report(notices)
    expected = {name: evidence["inputs"][name] for name in ("Cargo.lock", "package-lock.json")}
    expected["packages/sdk/" + WASM] = digest["files"]["package/" + WASM]
    enforce(data["sha256"] == expected, "Inventory differs from verified build")
    sdk = ROOT / "packages/sdk"
    metadata = (sdk / "package.json").read_bytes()
    enforce(digest_bytes(metadata).hexdigest() == digest["files"]["package/package.json"],
            "Review SDK metadata mismatch")
    package = json.loads(metadata)
    enforce(package["private"] is True and package["version"] == data["sdk"],
            "Unexpected SDK identity")
    license_bytes = (sdk / "LICENSE").read_bytes()
    enforce(license_bytes == (ROOT / "LICENSE").read_bytes() and license_bytes.strip()
            and digest_bytes(license_bytes).hexdigest() == digest["files"]["package/LICENSE"],
            "Review first-party license mismatch")
    result = {
        "schema": 1,
        "purpose": "Private review only. No distribution clearance or independent attestation.",
        "scope": [
            "Default WASM normal and build registry crates. Inclusion does not prove linkage.",
            "Notice discovery uses reviewed archive filenames. Check other embedded terms manually.",
            "Excludes toolchains, standard library, npm tooling and demo-only dependencies.",
            "Review generated glue, license alternatives, modifications and attribution obligations separately.",
        ],
        "sdk": {key: package[key] for key in ("name", "version", "license")},
        "licenseText": license_bytes.decode("utf-8"),
        "archiveSha256": digest["tgz"],
        "memberSha256": digest["files"],
        "inputSha256": evidence["inputs"],
        "components": components(data, notices),
    }
    # Recheck the archive and local files after the Cargo inventory scan.
    verify(evidence, candidate, ROOT)
    return (json.dumps(result, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true", help="Compare existing evidence without writing")
    args = parser.parse_args()
    candidate = args.candidate
    output = ROOT / "target/attribution-review.json"
    enforce(candidate.resolve() != output.resolve(), "Archive and output must be distinct")
    payload = bundle(candidate)
    if args.check:
        enforce(output.is_file() and not output.is_symlink() and output.stat().st_nlink == 1
                and output.read_bytes() == payload, "Missing or stale attribution report")
        return
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as staged:
        staged.write(payload)
    Path(staged.name).replace(output)
    print(output.relative_to(ROOT), sha256(output))


if __name__ == "__main__":
    main()
