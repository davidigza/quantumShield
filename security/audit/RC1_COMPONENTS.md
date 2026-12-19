# Private RC1 component review · 2026-12-19

This review covers the [eight-member archive](TEST_EVIDENCE.md) with SHA-256 `43cd69ddf05ec2ebccdd0a1a1cc2c96af822961809d54027f9553549085658f3`. Keep it private. The SDK ships compiled JS, generated bindings, declarations, a WASM module, package metadata and the project license. It declares no npm runtime dependencies. The inventory covers build inputs, including code a linker might discard.

## Attribution map

Run these commands from the repository root with the original build evidence and dependency caches.

```sh
python3 -B scripts/reproduce_sdk.py --verify-only --candidate dist/quantumshield-sdk-0.1.0-rc.1.tgz
python3 -B security/test_inventory.py
python3 -B security/inventory.py
python3 -B security/sbom.py
python3 -B security/test_review_bundle.py
python3 -B security/review_bundle.py dist/quantumshield-sdk-0.1.0-rc.1.tgz
```

The inventory SHA-256 is `511f6afb7f93a7aad0673c1868fd23278e367fba27cb9ceffdf08ca9e40694b7`. The companion target/wasm-attributions.json has SHA-256 `a85bfe637315a20314a74efcb1ce0339d62a3ca915242ffe54f910177f8efa0e`. It maps exact crate versions and archive digests to 63 full texts. All 30 external entries include LICENSE-MIT and LICENSE-APACHE. Preserve both for review. The declared alternatives differ in order. Review the additional Unicode condition separately.

| Scope | Inputs | Additional files to retain |
| --- | --- | --- |
| Local Apache-2.0 | quantumshield-core, quantumshield-web, SDK | Root LICENSE matches package/LICENSE |
| Normal | cfg-if, cmov, crypto-common, ctutils, digest, getrandom, hybrid-array, js-sys, keccak, kem, ml-kem, module-lattice, num-traits, sha3, shake, sponge-cursor, wasm-bindgen, wasm-bindgen-shared, zeroize | Standard pair above |
| Normal | rand_core 0.10.1 | COPYRIGHT |
| Normal | typenum 1.20.1 | LICENSE |
| Normal | unicode-ident 1.0.27 | LICENSE-UNICODE from the pinned archive, including its original copyright |
| Build and macro | autocfg, bumpalo, proc-macro2, quote, rustversion, syn, wasm-bindgen-macro, wasm-bindgen-macro-support | Standard pair above. Check generated output too |

RC1 omits the third-party bundle. Before distribution, review embedded attribution, generated glue and Rust standard library contributions, including the toolchain's COPYRIGHT-library.html. Resolve the applicable license alternatives, preserve relevant notices and check the final delivered files against that review. Refer to [Apache section 4](https://www.apache.org/licenses/LICENSE-2.0#redistribution) and the [Unicode terms](https://www.unicode.org/license.txt). The pinned archive remains the source for version-specific text. Any repack needs a new candidate identity and renewed verification.

The private target/attribution-review.json combines the complete detected texts with the license, source hashes and eight member digests. Repeated generation produced SHA-256 `cd32ce4e8e68dc3e18229c27c51df61090f18050754b3e5a91e5070e5733ed51`. Require a successful exit before using the output. A failed check preserves the previous file.

## Coverage and open evidence

* The [dependency checks](../README.md) passed again offline with RustSec 5b2b7853 and the recorded npm OSV snapshot of 234,594 entries against 66 development packages. Duplicate crypto-common and cpufeatures warnings remain in the broader graph. Refresh both databases before release. Local OSV input has no enforced freshness. Installed file checks cover only the local platform.
* Keep the ml-kem 0.3.8 provider review open under [ADR 1](../../docs/decisions/0001-kem.md). Matching archive bytes and functional tests do not establish independent provider assurance.
* The component lists cover 32 Rust inputs and 66 npm tools. They omit the compiler, system runtime, generated JS identity and whole tarball identity. Use the build manifest for member hashes. Both fresh macOS ARM64 reproductions selected wasm-bindgen 0.2.130 with SHA-256 `8d56b577cb7f45f067a7c072a4c4f08ce894dd0e2d8f6a558dc1f7f0e7d875d2`. See [observation limits](../../docs/reproducibility.md#observe-the-binding-generator). Verify tool provenance and review generated output before promotion.
* Require an immutable revision, a hosted build matching the reviewed digest and authenticated provenance. Two local builds share the host and caches. This internal inventory cannot authorize release.
