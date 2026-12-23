"""Emit a private digest-only inventory. Never bundle, upload or approve files."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from reproduce_sdk import MEMBERS, OUTPUT, ROOT, verify, verify_revision

ARCHIVE = "dist/quantumshield-sdk-0.1.0-rc.3.tgz"
PIN = "ea0946273ae1d22350a235e435706fb5b287b29e791c10977c18bcb69548b934"
# No directory globs or file discovery. Review additions explicitly.
SCOPE = {
    "build": """
        LICENSE Cargo.toml Cargo.lock tsconfig.json package.json package-lock.json
        crates/core/Cargo.toml crates/core/src/lib.rs crates/core/src/kem.rs crates/core/src/qs01.rs
        crates/web/Cargo.toml crates/web/src/lib.rs crates/web/src/qs01.rs
        packages/sdk/LICENSE packages/sdk/package.json packages/sdk/src/index.ts
        scripts/build_wasm.py tests/acvp/Cargo.toml tests/acvp/src/lib.rs
    """.split(),
    "verification": """
        .github/workflows/checks.yml deny.toml scripts/candidate.py scripts/sdk_policy.py
        scripts/bindgen_evidence.py scripts/bindgen_release.py scripts/reproduce_sdk.py
        scripts/audit_inventory.py scripts/test_audit_inventory.py scripts/test_reproduce_sdk.py
        scripts/replay.py scripts/test_replay.py
        scripts/test_build_wasm.py scripts/test_bindgen_release.py scripts/test_name_trial.py
        security/inventory.py security/check_npm.py security/verify_files.py security/verify_npm.py
        security/review_bundle.py security/sbom.py security/validate_sbom.py
        security/test_inventory.py security/test_check_npm.py security/test_verify_npm.py
        security/test_review_bundle.py security/test_sbom.py security/cbom.py security/test_cbom.py
    """.split(),
    "test": """
        crates/core/examples/interop.rs crates/core/tests/acvp.rs crates/core/tests/provider_boundary.rs
        test-vectors/README.md test-vectors/extract.py test-vectors/test_extract.py test-vectors/ml-kem-768.txt
        examples/verified-kem/loader.ts examples/verified-kem/tsconfig.json examples/verified-kem/test.mjs
        tests/interop.mjs tests/check.mjs tests/lifecycle.mjs tests/scoped-memory.mjs tests/worker.mjs
        tests/node-worker.mjs tests/package.mjs tests/type-contract.ts tests/consumer-worker.ts
        apps/web/app.js apps/web/index.html apps/web/style.css web-test.mjs
    """.split(),
    "diagnostic": """
        apps/diagnostic/index.html apps/diagnostic/main.js apps/diagnostic/worker.js apps/diagnostic/style.css
        scripts/diagnostic.py scripts/test_diagnostic.py tests/diagnostic.mjs
    """.split(),
    "reference": """
        ARCHITECTURE.md THREAT_MODEL.md SECURITY.md README.md security/README.md
        examples/verified-kem/README.md docs/decisions/0005-product.md
        docs/decisions/0001-kem.md docs/decisions/0002-scoped-sdk.md docs/reproducibility.md
        security/audit/TECHNICAL_SCOPE.md research/providers.md research/kem-guidance.md
        research/libcrux-evidence.md
    """.split(),
}


def file_digest(root, name):
    parts = name.split("/")
    if any(part in ("", ".", "..") for part in parts) or "\\" in name or ":" in name:
        raise ValueError("Invalid review path")
    path = root
    for part in parts:
        path = path / part
        if path.is_symlink():
            raise ValueError(f"Unexpected link in {name}")
    if not path.is_file() or path.stat().st_nlink != 1:
        raise ValueError(f"Expected a single regular file for {name}")
    return sha256(path.read_bytes()).hexdigest()


def inventory(root, manifest, archive, revision=None):
    sections = {group: {name: file_digest(root, name) for name in paths}
                for group, paths in SCOPE.items()}
    files = {name: digest for section in sections.values() for name, digest in section.items()}
    if len(files) != sum(map(len, SCOPE.values())):
        raise ValueError("Duplicate review path")
    if manifest["inputs"] != sections["build"] or manifest.get("relocatedRegistry") is not True:
        raise ValueError("Review build inputs or refresh relocated build evidence")
    if file_digest(root, archive) != PIN:
        raise ValueError("Unexpected review archive")
    for member in MEMBERS:
        file_digest(root, "packages/sdk/" + member.removeprefix("package/"))
    verify(manifest, root / archive, root)
    if revision is not None:
        verify_revision(root, revision, files, extra=sorted(files.keys() - sections["build"].keys()))
    sboms = {path: file_digest(root, path) for path in
             ("target/wasm-build.cdx.json", "target/npm-dev.cdx.json")}
    subprocess.run([sys.executable, "-B", "security/sbom.py", "--check"], cwd=root, check=True)
    attribution = "target/attribution-review.json"
    digest = file_digest(root, attribution)
    subprocess.run([sys.executable, "-B", "security/review_bundle.py", archive, "--check"],
                   cwd=root, check=True)
    if file_digest(root, attribution) != digest:
        raise ValueError("Attribution changed during verification")
    return {"schema": 3, "sbomSha256": sboms, "attributionSha256": digest,
            "purpose": "Internal review only. No disclosure approval.",
            "revision": revision, "sourceSha256": sections, "archiveSha256": PIN,
            "memberSha256": manifest["first"]["files"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", help="Require a full immutable Git revision for all listed files")
    parser.add_argument("--ci-archive", action="store_true", help="Use the local CI staging directory")
    args = parser.parse_args()
    file_digest(ROOT, OUTPUT.relative_to(ROOT).as_posix())
    archive = ARCHIVE.replace("dist/", "target/candidate/") if args.ci_archive else ARCHIVE
    report = inventory(ROOT, json.loads(OUTPUT.read_bytes()), archive, args.revision)
    payload = (json.dumps(report, indent=2, sort_keys=True) + "\n").encode()
    output = OUTPUT.with_name("audit-inventory.json")
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        staged = Path(tmp) / output.name
        staged.write_bytes(payload)
        staged.replace(output)
    print("Revision", report["revision"] or "UNVERIFIED")
    print(output.relative_to(ROOT), sha256(payload).hexdigest())


if __name__ == "__main__":
    main()
