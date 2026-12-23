# SDK candidate evidence and release decision

## RC3 verification

All six [hosted jobs for 45daaaa](https://github.com/davidigza/quantumShield/actions/runs/50645652818) passed including the schema 3 and cryptographic inventory checks. Although the commit subject mentions RC4, the package metadata and verified archive still identify RC3. Running `python3 -B scripts/audit_inventory.py --revision 45daaaa50778daef3ecb9855e0c96821ed7eefb4` locally matched 85 selected sources, eight package members, both SBOMs and the attribution report. The saved schema 3 inventory has SHA-256 `bea11cfcf6847e0a49db742b788f444ae1a012a982a6e56e5264b762631bf396`. The native FacePilot experiment is outside the SDK review.

### Original RC3 build

Private SDK 0.1.0-rc.3 matches revision `0fb7c7116d7fa60e5c8d0d863b5caa637df08584`. All six [hosted jobs](https://github.com/davidigza/quantumShield/actions/runs/50641848317) passed for that push to main. Native targets covered Windows, macOS and Ubuntu x64 and ARM64. Dependencies passed. The [Linux web job](https://github.com/davidigza/quantumShield/actions/runs/50641848317/job/156263576894) verified the full archive digest against the reviewed macOS build, both clean builds, the binding generator and source revision. Package, browser, worker, lifecycle, demo and inventory checks also passed. The later local cryptographic inventory and vault proposals are outside this run.

The revision-specific inventory below was generated locally using that commit in an isolated directory and the existing candidate files. The check matched 83 source files against Git, eight package members, the archive and both component lists. Regenerating the diagnostic ZIP and attribution report from that revision produced the same hashes as the local originals. This inventory is unsigned. Use the reviewed revision when reproducing it. A working-tree draft may have a different file list and a null revision.

| Local artifact | SHA-256 |
| --- | --- |
| dist/quantumshield-sdk-0.1.0-rc.3.tgz | ea0946273ae1d22350a235e435706fb5b287b29e791c10977c18bcb69548b934 |
| packages/sdk/dist/wasm/quantumshield_web_bg.wasm | eb224d07d5fee0a34b0b85f4be13bfc48121849945f26dfaf3ab1e60b2f5975e |
| Mobile diagnostic ZIP | 91ddfc54217e2689a235bdceaca44b82168f5fd8b6dd7cdec68ac7ca6103bd16 |
| target/attribution-review.json | 29a3a39da904e2426e43b3e8fb9aa4db9ba2b7c668d5427ff135362350359b7d |
| target/wasm-build.cdx.json | 6d44bc9ae8f4cd31b160e3d44ddbffeca96beca5e0467db8a1427ac1e51cd5cc |
| target/npm-dev.cdx.json | a6d2261051a41f3a556d35e2dc87323cc95803bd154676f15a6398c970b7b81f |
| target/audit-inventory-0fb7c7116d7fa60e5c8d0d863b5caa637df08584.json | df8742e0bcf0afc55f456745fcfd20fcd700463f87afb6c2b457f28f4e7b4088 |

* Two clean builds and two additional [CLI comparison builds](../../docs/reproducibility.md#name-section-comparison) matched all eight members and the complete 29,722-byte archive. Only package.json and the 53,994-byte WASM differ from RC2. The WASM matches the earlier isolated trial. Its package version and archive digest are new.
* The isolated core, default workspace, all features, formatting, Clippy on native and WASM, rustdoc and the pinned 80-case ACVP fixture check passed. The separate WASM harness ran those vectors. Native Rust, Node OpenSSL and experimental Node Web Crypto passed exchange tests. The Node interfaces share the same crypto stack.
* The installed package matched the candidate. Node workers, Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 passed interoperability, lifecycle and module worker tests. All 15 desktop diagnostic scenarios passed. The Chrome QS01 regression was separate. See [measurements](../../benchmarks/rc3.md) for the local sampling limits.
* The staged ZIP matched its nine files. Synthetic RC2 report fields were rejected against RC3. Obtain fresh [Safari](../../docs/iphone.md) and [Chrome](../../docs/android.md) reports with physical device details before mobile claims.
* Both component lists passed offline schema checks. Attribution review and independent assessment remain open. Repeat hosted verification if the candidate changes.

### RC3 attribution coverage

The private report above matches the RC3 archive. All 30 registry inputs (22 normal and eight build dependencies) matched the WASM component list by name, version, SHA-256, scope and declared license expression. Archive checksums matched Cargo.lock. The remaining two components are the local core and web crates.

Each registry input has LICENSE-APACHE and LICENSE-MIT. The 63 files also include COPYRIGHT for rand_core 0.10.1, LICENSE for typenum 1.20.1 and LICENSE-UNICODE for unicode-ident 1.0.27. Retain all three additional files for review. The inventory describes build inputs. Linkage, generated bindings, toolchain contributions, license choices and distribution obligations still require review.

The [schema 3 inventory check](README.md#private-digest-inventory) was added locally after the original hosted run. Only the original 0fb7c71 inventory above retains schema 2.

## RC2 · 2026-12-20

The local [candidate procedure](../../docs/reproducibility.md) matched the selected inputs at `9ac1045bb6e625babc1ff08c2dea26b90af1eea4`. The [hosted run](https://github.com/davidigza/quantumShield/actions/runs/50597510419) passed dependencies and four native jobs. The [Linux web job](https://github.com/davidigza/quantumShield/actions/runs/50597510419/job/156124803004) passed the two-build comparison and failed the reviewed archive digest step. The [diagnostic run at 43da487](https://github.com/davidigza/quantumShield/actions/runs/50598487077/job/156127851725) isolated the mismatch to `package/dist/wasm/quantumshield_web_bg.wasm`. The other seven member hashes matched. The [5d5c0f0 run](https://github.com/davidigza/quantumShield/actions/runs/50599324596/job/156130436524) reported a difference only in the packaged custom section group. The [fb2096e web job](https://github.com/davidigza/quantumShield/actions/runs/50608356161/job/156158789307) confirmed an exact match after excluding the single `name` section. The original archive failed its required digest check. Later release checks did not run. The hashes below describe local artifacts. Physical device results and independent assessment remain pending.

| Artifact | SHA-256 |
| --- | --- |
| dist/quantumshield-sdk-0.1.0-rc.2.tgz | 4fa318bb6a37b22ce1f5f99cfb210e8b5e0a4f88e6c000d3bae4875c9f38a079 |
| quantumshield_web_bg.wasm | 5215b1da8083306ab44b9d3c1b3cae67bebaa436b2f928976d5a81cb0645e2fb |
| Mobile diagnostic ZIP | 925cc1b7d2f137cabd17dc22887c58ab8361703c7789290549b41498f17b5220 |
| target/attribution-review.json | 55692f1fd98b90fc71fb3e01913acdc7914967bfbefaf5eee62095d6c6a05e04 |
| target/wasm-build.cdx.json | 8f0cc823085fb1bf39a05105ecf4ef8381ad29b38f2dafb3ffee3c554da6acdb |
| target/npm-dev.cdx.json | a6d2261051a41f3a556d35e2dc87323cc95803bd154676f15a6398c970b7b81f |

* Four builds across two local Cargo registry paths matched the complete 33,392-byte package and all eight members. See the [tool verification](../../docs/reproducibility.md#reviewed-binding-generator) for shared trust assumptions.
* On macOS ARM64, isolated core and workspace tests, all features, formatting, native and WASM Clippy with and without optional features and the isolated WASM core build passed. The pinned sample extraction check, 80 WASM cases and bidirectional Rust and Node OpenSSL 3.5.8 exchanges passed. Native and WASM clients also passed direct raw-public key exchange with the [Node Web Crypto API](https://nodejs.org/api/webcrypto.html). Node 24.22.0 marked these methods experimental. Both host API tests use the Node crypto stack.
* Chromium 161.0.8219.4, Firefox 162.0.1 and WebKit 27.2 passed the installed package consumer, interoperability and workers. A Vite ES module worker loaded the installed WASM under /consumer/ and reported the matching asset hash and URL. The page and worker confirmed key agreement using synthetic inputs. All 15 desktop diagnostic scenarios passed. The nested deployment case also checked five same-page retries per engine with distinct downloads, including identity changes, absent metadata and recovery. Node and isolated browser pages ran [the same lifecycle workload](../../tests/scoped-memory.mjs). WASM linear allocation remained at 1,179,648 bytes after sequential warmup and 1,245,184 after concurrent warmup. This does not measure JavaScript heap usage or establish physical erasure. The separate Chrome demo regression passed.
* All 32 script and 24 security tests passed. The cached advisory screens and local installed-file check passed with the [existing coverage limits](../README.md). The 30 external crate inputs and 63 notice texts remain unchanged. Review their distribution obligations separately.
* The RC1 phone report was rejected for RC2. Obtain new [Safari](../../docs/iphone.md) and [Chrome](../../docs/android.md) device evidence. Do not send the RC1 archive or old diagnostic ZIP as current materials.

### Isolated name-section trial

For historical reproduction in a separate checkout of `fb2096eb6cc71825ad5292c8f785b3bdcf5f5d70`, run `python3 -B scripts/test_name_trial.py` from the repository root with the [reviewed CLI](../../docs/reproducibility.md#reviewed-binding-generator) on PATH and the locked build caches populated. The trial uses disposable copies and checks all eight package members. The [Linux diagnostic](https://github.com/davidigza/quantumShield/actions/runs/50608356161/job/156158789307) and macOS ARM64 each reproduced the following experimental bytes with both default and relocated Cargo registries.

| Experimental artifact | SHA-256 |
| --- | --- |
| WASM without debug names | eb224d07d5fee0a34b0b85f4be13bfc48121849945f26dfaf3ab1e60b2f5975e |
| Full npm archive with unchanged test version | abd62db2c9ffde96461ed352dc442027e08a13d7cf8967d89e1a759fd41112fe |

The trial package retains RC2 metadata solely for comparison. Never distribute it or substitute its digest for the RC2 pin. A successor needs its own version, reviewed archive hash, complete hosted run, device evidence and independent review. Omitting names reduces stack trace detail.

## RC1 · historical evidence only

The selected inputs subsequently matched 408b07b. The [web comparison failed](https://github.com/davidigza/quantumShield/actions/runs/50497465375/job/155813192574). The archived WASM embeds a local path. Keep historical artifacts private and use their matching sources and evidence for any historical recheck.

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

Internal evaluation only. Hosted checks passed for the exact RC3 revision above. Independent assessment, remediation and retesting, distribution and advisory review, and verified delivery provenance remain required before release. The physical iPhone report covers RC1 only. Repeat on RC3 with the Safari version recorded and obtain a physical Android Chrome result. No publication or external handoff has been authorized.
