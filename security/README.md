# Dependency checks · 2026-12-19

This is a point-in-time engineering check. It cannot certify provenance, legal compliance or the absence of vulnerabilities. First-party code uses [Apache-2.0](../LICENSE). Third-party terms remain separate.

## Rust

Use the project-local installation below for the same check as the dependency job. Upstream documentation describes the [advisory](https://embarkstudios.github.io/cargo-deny/checks/advisories/cfg.html) and [license](https://embarkstudios.github.io/cargo-deny/checks/licenses/cfg.html) policies.

```sh
cargo install cargo-deny --version 0.22.3 --locked --root "$PWD/target/security-tools" --target-dir "$PWD/target/deny-build" -j 4
target/security-tools/bin/cargo-deny --locked check
target/security-tools/bin/cargo-deny --locked --offline check
```

The first check fetches the RustSec database. The second uses cached data subject to the seven-day staleness limit. The checked snapshot was [5b2b7853](https://github.com/RustSec/advisory-db/tree/5b2b7853b76ff541d8c5af72de0f8b919abed179). All features, including the demo, passed advisories, bans, dependency license expressions and sources. The updated policy includes private workspace packages in the license check. This policy allows eligible alternatives in SPDX OR expressions. It does not select the product license or collect distribution notices.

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

## Installed npm files

On macOS or Linux run `python3 -B security/test_verify_npm.py` and `python3 -B security/verify_npm.py` immediately after the locked installation with scripts disabled. The latter uses npm's configured cache. For the current flat layout it hashes each installed archive against the lockfile's SHA-512, compares the full installed package file set and contents without extracting files to disk, and checks executable symlinks. The archive-verified package.json must match the installed name, locked version and executable map. A string bin declaration uses the unscoped package name. Only relative paths inside the declaring package are accepted, with one optional leading ./ prefix. Missing mandatory packages, unexpected packages and unavailable archives fail the check. Review cache format or package layout changes before updating it.

Absent optional packages are counted separately. The check excludes npm metadata and .vite at the node_modules root, file modes, package selection for other platforms and tool provenance. Review the lockfile and any updates independently. Matching bytes alone cannot establish trust.

## Local dependency inventory

After `cargo fetch --locked`, run `python3 -B security/inventory.py --cargo-only` before compiling. This checks registry archives against Cargo.lock and compares each extracted file against the corresponding archive without executing the package. Only the root .cargo-ok marker is excluded from the file comparison. Links, missing or additional files and changed bytes fail the check. It requires the standard Cargo registry cache layout.

After `npm run build`, run `python3 -B security/test_inventory.py` and `python3 -B security/inventory.py`. The latter repeats the comparison, writes target/security-inventory.json and prints its SHA-256. No installation or network access occurs during inventory generation.

The report records all locked Cargo packages and checks cached registry archives against Cargo.lock. It assigns each package to its first matching scope in this order.

1. wasm-normal includes the web crate and normal wasm32 dependencies excluding proc macros.
2. wasm-build adds build dependencies and proc macros.
3. demo-only adds packages selected by the qs01-demo feature.
4. other-locked includes remaining targets and test-only packages.

The report includes the SDK WASM and both lockfile hashes, plus npm development packages with their declared license and integrity metadata. These are resolved graph scopes, not byte-level proof that each dependency survived linking. The inventory excludes toolchain integrity, provenance and changes after verification. The npm file check runs separately. The JSON is project-specific evidence and makes no claim to SPDX or CycloneDX conformance.

The same inventory command creates target/wasm-attributions.json from checksum-verified Rust archives in the normal and build graphs. This review artifact preserves the declared license expressions and the texts of detected license, notice and copyright files. New filename conventions and missing expected files require human review. Review third-party sources, code generation, toolchains and applicable obligations before packaging notices. The SDK carries a copy of the root license. Verify any additional distribution notices separately.

## Component lists

After building the SDK, run `python3 -B security/test_sbom.py` and `python3 -B security/sbom.py`. The latter derives two [CycloneDX 1.6](https://cyclonedx.org/docs/1.6/json/) documents from a fresh inventory.

* target/wasm-build.cdx.json identifies the WASM file by hash. Components cover the locked normal and build graphs. Archive hashes refer to crates.io inputs. Local workspace crates declare Apache-2.0 and have no registry identifier.
* target/npm-dev.cdx.json identifies package-lock.json by hash. It includes all locked development tools including other platforms. SHA-512 values come from the lock. The installed archive check is separate.

These are flat build input lists. They exclude compilers, system libraries, browser binaries and validation tools. They establish neither individual linkage nor transitive dependency edges. Do not use them as a signed distribution manifest.

For a separate structural check, prepare the three [official schema files](https://github.com/CycloneDX/specification/tree/1.6/schema) and an isolated validator. The local run used Python 3.13 and the versions below. Review validation tools before reuse. This optional step is outside the product build.

```sh
mkdir -p target/research/cyclonedx
curl --fail --silent --show-error -o 'target/research/cyclonedx/#1.schema.json' 'https://raw.githubusercontent.com/CycloneDX/specification/1.6/schema/{bom-1.6,spdx,jsf-0.82}.schema.json'
python3.13 -m pip install --only-binary=:all: --target "$PWD/target/schema-validator" \
  jsonschema==4.25.1 attrs==26.1.0 jsonschema-specifications==2025.9.1 referencing==0.37.0 rpds-py==2026.9.1
PYTHONPATH="$PWD/target/schema-validator" python3.13 -B security/validate_sbom.py
```

The validator checks schema digests and resolves references locally. Structural validation does not check license obligations, identifiers, provenance or inventory completeness.

## Local cryptographic inventory

After `npm run candidate` and generating both component lists, run from the repository root with Node and locked Cargo inputs available.

```sh
python3 -B security/test_cbom.py
python3 -B security/cbom.py
python3 -B security/cbom.py --check
```

The project-specific `target/crypto-inventory.json` records three WASM digests. The SDK is tied to the pinned npm archive, its build manifest, the Cargo lock and the checked WASM SBOM. The QS01 demo and ACVP harness are separate local outputs. CI selects its own archive with `--ci-archive`. Check mode regenerates the expected bytes in memory and rejects any difference without rewriting the report.

The mapping covers API-level algorithms in [the KEM](../crates/core/src/kem.rs), [QS01](../crates/core/src/qs01.rs) and [fixture tests](../crates/core/tests/acvp.rs). The provider versions come from locked normal dependency graphs. The sizes describe encodings and inputs, including the test-only expanded decapsulation key in [FIPS 203, Table 3](https://nvlpubs.nist.gov/nistpubs/fips/nist.fips.203.pdf). No key values, event streams or device metadata are collected. Node inspects module exports without instantiating the modules.

Review this mapping after any provider, export, parameter or feature change. It cannot discover internal primitives or prove that a dependency survived linking. Export checks cannot establish provenance or freshness of demo and test builds. Rebuild them from reviewed inputs before generating a new baseline. This JSON supplements the CycloneDX lists and makes no schema compliance or runtime attestation claim.
