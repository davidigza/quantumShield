# Dependency checks · 2026-12-19

This is a point-in-time engineering check. It cannot certify provenance, legal compliance or the absence of vulnerabilities. The repository has no selected distribution license.

## Rust

Use the project-local installation below for the same check as the dependency job. Upstream documentation describes the [advisory](https://embarkstudios.github.io/cargo-deny/checks/advisories/cfg.html) and [license](https://embarkstudios.github.io/cargo-deny/checks/licenses/cfg.html) policies.

```sh
cargo install cargo-deny --version 0.22.3 --locked --root "$PWD/target/security-tools" --target-dir "$PWD/target/deny-build" -j 4
target/security-tools/bin/cargo-deny --locked check
target/security-tools/bin/cargo-deny --locked --offline check
```

The first check fetches the RustSec database. The second uses cached data subject to the seven-day staleness limit. The checked snapshot was [5b2b7853](https://github.com/RustSec/advisory-db/tree/5b2b7853b76ff541d8c5af72de0f8b919abed179). All features, including the demo, passed advisories, bans, dependency license expressions and sources. Private workspace packages are excluded from the license check. This policy allows eligible alternatives in SPDX OR expressions. It does not select the product license or collect distribution notices.

Two duplicate-version warnings remain in the full graph. The optional AES-GCM stack uses cpufeatures 0.2 and crypto-common 0.1 while the KEM graph uses 0.3 and 0.2 respectively. The default native core shows no duplicates with `cargo tree -p quantumshield-core --locked --duplicates`. Reassess on upgrades. The install of cargo-deny itself reported yanked serde, serde_core and serde_derive 1.0.229 in its own locked build. They are absent from this product lockfile. Review tool provenance and replace the tool pin when a reviewed build resolves that issue.

## npm

Run with Python 3.11 or newer. The check downloads the full public [OSV npm export](https://osv-vulnerabilities.storage.googleapis.com/npm/all.zip) without submitting the project's package list. Use a fresh download for each assessment.

```sh
mkdir -p target/research
curl -fsSL --retry 2 -o target/research/npm-osv.zip https://osv-vulnerabilities.storage.googleapis.com/npm/all.zip
python3 -B security/test_check_npm.py
python3 security/check_npm.py target/research/npm-osv.zip
```

The local screen checks the root v3 lockfile's development-only entries, canonical registry URL, SHA-512 field format and declared license. Only optional fsevents 2.3.3 currently declares an install script. Use npm ci with scripts disabled in CI. The SDK package ships without npm dependencies. This screen compares stable releases to explicit versions and [OSV SEMVER ranges](https://ossf.github.io/osv-schema/) of non-withdrawn npm entries. Review other range types, unrecognized formats or policy changes before accepting them. It is not a full npm audit or an independent integrity verification of downloaded tarballs.

The snapshot SHA-256 was 5e0a8ed3d3238719ef2046ff8f4b889d0f1c6f7429235301caee05872dba87cb. Of 234,594 records, 153 affected entries matched package names. None matched the installed lockfile versions. All 66 development packages had eligible declared licenses, including 12 MPL-2.0 build-tool entries. Review all license texts and attribution obligations before distributing artifacts. Snapshot data and the resulting findings may change between runs.

## Local dependency inventory

After `cargo fetch --locked` and `npm run build`, run `python3 -B security/test_inventory.py` and `python3 -B security/inventory.py`. The latter writes target/security-inventory.json and prints its SHA-256. It requires the standard Cargo registry cache layout. No installation or network access occurs during inventory generation.

The report records all locked Cargo packages and checks cached registry archives against Cargo.lock. It assigns each package to its first matching scope in this order.

1. wasm-normal includes the web crate and normal wasm32 dependencies excluding proc macros.
2. wasm-build adds build dependencies and proc macros.
3. demo-only adds packages selected by the qs01-demo feature.
4. other-locked includes remaining targets and test-only packages.

The report includes the SDK WASM and both lockfile hashes, plus npm development packages with their declared license and integrity metadata. These are resolved graph scopes, not byte-level proof that each dependency survived linking. The checks do not verify extracted source files, npm archives, toolchain integrity or provenance. The JSON is project-specific evidence and makes no claim to SPDX or CycloneDX conformance.
