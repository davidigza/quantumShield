# RC1 evidence and release decision

Local private build on 2026-12-19, based on Git revision 7b5b689e0550dfde9b9b0503218038855b1ff35a with uncommitted changes. The base revision does not identify this candidate. See the [earlier hosted checks](../../STATUS.md#hosted-verification--2026-12-19) for historical context only.

| Artifact | SHA-256 |
| --- | --- |
| dist/quantumshield-sdk-0.1.0-rc.1.tgz | 43cd69ddf05ec2ebccdd0a1a1cc2c96af822961809d54027f9553549085658f3 |
| quantumshield_web_bg.wasm | d5ac5671a6e5a583bf7f4d65989d1e14decceabfcdf10c02048f6df57f7a5852 |
| test-vectors/ml-kem-768.txt | 217a52ae9efd0452fd3a5977d48bfbdf039202e39557e73741fb19f4c4f3e017 |

## Local results

Apple M4, macOS ARM64, Rust and Cargo 1.100.1, wasm-pack 0.15.1, TypeScript 7.1.2, Node 24.22.0, npm 11.19.1. Use [the candidate procedure](../../docs/reproducibility.md) and [dependency checks](../README.md).

| Check | Result and limit |
| --- | --- |
| Native and WASM | Locked isolated core and all-feature native tests, rustfmt and all-feature native and WASM Clippy passed. Default KEM and optional demo tested separately. |
| Candidate | Two fresh builds matched all eight members and the entire local archive. Shared toolchain and caches. No signature or cross-host identity check. |
| Interoperability | 80 pinned cases in the separate harness. Native and WASM exchanged successfully with Node OpenSSL 3.5.8. Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 passed browser and worker tests. |
| Consumers | Offline package installation, TypeScript contract, two Node workers and the RC1 archive comparison, all eight installed files and a Vite subpath application in Chromium, Firefox and WebKit passed. Separate Chrome demo regression passed. |
| Lifetimes | Node linear memory held at 1,179,648 bytes across 2,048 sequential exchanges and 1,245,184 across 128 batches of 12 after warmup. No guarantee about JS heap, erasure or timing. |
| Mobile diagnostic | Three desktop engines at 375 × 667 passed root and nested deployments, absent-WASM, absent-worker and incorrect-digest scenarios including actual JSON downloads. See the physical run below. |
| Dependencies | Cached RustSec and npm OSV screens passed with previously documented limits. 53 Cargo archives, 19 installed npm packages and two structured component lists checked. Review notices, uninstalled optional packages and toolchain provenance separately. |

## Physical iPhone

On 2026-12-19 the owner submitted a report and confirmed a physical iPhone 15 Pro running iOS 27.2.1 with Safari. The Safari version was not recorded. The report contains no device attestation. All nine checks passed, including key agreement and the module worker. The validator matched the SDK archive and WASM digests above.

Run this check with the original private download (SHA-256 `c10e7e97071c5d6cf2588711ddddede8100e88bd91cffe567ad8465db8992b5a`).

```sh
python3 -B scripts/diagnostic.py dist/quantumshield-sdk-0.1.0-rc.1.tgz --report "$HOME/Downloads/quantumshield.json"
```

## Experimental QS01 manual exchange

On 2026-12-19 the owner reported that Safari on the same iPhone recovered the original test message encrypted on the Mac for the phone's public key. The Mac rejected the same ciphertext with its own session key. This separate demo has no machine-readable report or verified build identifier. It provides no evidence of a messaging API in the RC1 archive.

See the [RC1 component and attribution review](RC1_COMPONENTS.md) for missing distribution evidence.

## Decision

Internal evaluation only. Obtain fresh hosted checks for an immutable candidate, independent review, appropriate attribution and advisory review, and verified delivery provenance before release. The physical run covers only the reported configuration. Record the Safari version before closing DEVICE-01. Production use remains blocked pending external assessment and remediation. A change to this candidate requires fresh evidence.
