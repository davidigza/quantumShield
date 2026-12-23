# Local SDK build comparison

Run from the root with the locked Rust dependencies, initialized npm toolchain and wasm-bindgen matching Cargo.lock available to wasm-pack. Use the same build tools as in [STATUS.md](../STATUS.md). Run the private candidate workflow below. Only use locally built archives. The workflow builds the SDK, demo and separate vector harness, packs to a temporary directory, compares two independent build directories and preserves any different archive already at the destination. It then checks a package consumer, interoperability and lifecycle. Require successful exit of the entire command. The existence of a tarball alone is insufficient.

For RC3, local staging checks the complete archive against the reviewed SHA-256 even on the first run with an empty `dist`. The filename must match the SDK version. Conflicting destinations and symbolic links stop staging before the build report is replaced. The two-build comparison checks the same pin again. RC2 remains archived separately. Keep its artifacts outside the RC3 staging directory.

```sh
npm run candidate
archive=dist/quantumshield-sdk-0.1.0-rc.3.tgz
python3 -B scripts/diagnostic.py "$archive"
npm run test:package -- --browser --candidate-dir=dist
npm run test:browsers
npm run test:diagnostic
npm test
```

Use the [iPhone](iphone.md) or [Android](android.md) procedure for a physical device. These local runs do not publish or sign anything.

The script copies selected sources and manifests into two new temporary directories. It hashes inputs, uses separate Cargo targets and TypeScript outputs, packs twice and compares the SHA-256 digests of the two tgz archives and their eight members including LICENSE. It then verifies the candidate against that evidence and the local distribution files. Both builds share the local host, tool binaries, original locked archives and installed TypeScript. The second build gets a separate temporary Cargo home. The test makes no cross-host or provenance guarantee. Cargo and npm are set to offline mode. wasm-pack manages its own helper cache.

The output at target/sdk-reproducibility.json contains tool versions and hashes. To recheck against existing evidence, add --verify-only. Run a full comparison again when build inputs, tools, environment or build scripts change. Only selected source/manifests and final files are compared by the quick check. A local manifest can be modified alongside an archive and is not an authenticated attestation.

## Replay a prepared local candidate

Run `python3 -B scripts/replay.py` from the repository root in an idle, trusted checkout. This reuses the existing private RC3 archive, two-build evidence, installed dependencies, cached Cargo and npm archives, [security inventories](../security/README.md), attribution report, built WASM modules, staged diagnostic directory and ZIP. Keep the four pinned ACVP JSON inputs in `target/acvp` and the Playwright browsers in `target/browsers` or set `PLAYWRIGHT_BROWSERS_PATH`. Use the same npm cache as the original installation.

The runner requires offline Cargo and npm resolution and cached test vectors. Browser and package tests require local loopback. This is not a network sandbox. It runs the isolated core and all-feature workspace tests, installed consumer checks against the pinned archive, Node lifecycle, three browser engines, workers, independent peers and the desktop diagnostic suite. Cargo outputs, browser profiles, package test directories and caches may change. The archive and five evidence files must retain their digests. To check only the diagnostic directory and digest-named ZIP, run `python3 -B scripts/diagnostic.py dist/quantumshield-sdk-0.1.0-rc.3.tgz --check`.

Stop on any error. Preserve conflicting evidence for investigation. A passing replay checks the prepared files. It cannot establish a fresh build, current advisory status, Git revision, physical device behavior or external assessment. Repeat full builds and release checks separately.

## Stable source locations

The web build wrapper uses [rustc path remapping](https://doc.rust-lang.org/rustc/remap-source-paths.html) for Cargo registry source paths and checks the resulting WASM for known local path markers. Use Python 3.11 or later. Each full comparison now populates a fresh Cargo home using only the crates.io sparse registry configuration, selected index entries and checksum-verified archives from Cargo.lock. It requires the complete cache from cargo fetch --locked. The second build must unpack js-sys in the alternate location and reproduce all eight files and the tarball. The verifier replaces the prior report only after the requested checks succeed. The quick check reuses the saved evidence. This check covers known host paths and cannot prove that arbitrary private strings are absent.

The [RC1 web job](https://github.com/davidigza/quantumShield/actions/runs/50497465375/job/155813192574) failed during a combined step. RC1 contains a local Cargo registry path. Retain the old archive privately for historical checks. RC3 requires new device reports and a passing CI run. The workflow now reports build, digest, revision, helper and packaging checks separately.

## Observe the binding generator

On macOS and Linux, first build the SDK with npm run build to populate the wasm-pack cache. Each subsequent reproduction fingerprints installed wasm-bindgen binaries on PATH and in the default or WASM_PACK_CACHE helper directory. Use an absolute cache path. The verifier matches the wasm-pack 0.15.1 child invocation for the copied release module, rechecks the selected executable hash and compares its reported version to Cargo.lock. It retains only version and digest for each build under wasmBindgen. A missing helper, unexpected trace format or inconsistent records fail verification. Review logging changes on upgrades.

A trusted local host and build scripts are assumed. The trace is observational evidence. It cannot prove the origin of a binary or prevent a concurrent replacement. The quick check validates the recorded pair against Cargo.lock without invoking or authenticating the current executable. Regenerate manifests that predate this field with two fresh builds.

## Match selected inputs to a reviewed commit

Use a full commit ID obtained from the review or hosted run. The object must already be present locally. After the two-build comparison, set REVIEWED_COMMIT to the full ID of the reviewed revision. The latest recorded RC1 run covers a different revision. Repeat the checks for RC3.

```sh
python3 -B scripts/reproduce_sdk.py --verify-only \
  --candidate dist/quantumshield-sdk-0.1.0-rc.3.tgz \
  --expected-sha256 ea0946273ae1d22350a235e435706fb5b287b29e791c10977c18bcb69548b934 \
  --revision "${REVIEWED_COMMIT:?Set the full reviewed commit ID}"
```

Omit --verify-only for fresh builds. The check compares the exact path set and byte hashes of the selected licenses, manifests, lockfiles, Rust and TypeScript sources with regular Git blobs. It rejects changed line endings and ignores unrelated working tree changes, including review notes. Git replacement objects are disabled for this lookup. The comparison does not authenticate the commit, validate CI results, compare a remote binary, verify the host toolchain or sign an artifact.

The web job checks the selected inputs against GITHUB_SHA and compares the rebuilt archive with the RC3 digest in the workflow. Review that pin against the [candidate evidence](../security/audit/TEST_EVIDENCE.md) independently of CI. A change to the expected bytes requires a new candidate and review of the pin. A workflow change can also change the check itself.

If the reviewed RC3 digest differs, the verifier compares each of the eight members with its local reference hash. When those match, it compares the uncompressed TAR stream to separate TAR changes from gzip encoding changes. GitHub Actions receives an error annotation with fixed member names or the affected container layer. No payload, host path or environment value is included. Every mismatch still fails the job. See the [RC3 evidence](../security/audit/TEST_EVIDENCE.md) before interpreting hosted results.

For a changed WASM member, the verifier compares encoded sections in four groups. Code and data use IDs 10 and 11. Custom sections use ID 0. Other standard sections form the fourth group. The annotation lists changes relative to the macOS ARM64 reference. The two pre-bindgen entries correspond to the default and relocated registries, in that order. Both use the default registry reference. The last entry describes the packaged WASM against the packaged reference.

For example, `pre-bindgen match / custom, WASM groups: code` would indicate a custom-section difference for the relocated compiler output and a code difference in the packaged binary. These are byte comparisons. Grouping omits relative order across groups, does not validate instructions and cannot establish the cause. The local relocation test changed intermediate custom sections while both final modules matched. Keep the intermediate files private.

### Name section comparison

The [RC2 experiment](../security/audit/TEST_EVIDENCE.md#isolated-name-section-trial) isolated a difference in the WASM name section. For the default web SDK, the build checks the original module for local paths and removes exactly one canonical name section. The remaining bytes retain their original order, including producers and target features. Missing or duplicate canonical sections stop the build. Debug traces may lose readable symbols. The demo and ACVP harness retain their original build paths.

With the reviewed wasm-bindgen 0.2.130 CLI on PATH, run `python3 -B scripts/test_name_trial.py`. It builds RC3 in temporary directories using the default and relocated Cargo registries. It independently runs the same CLI with `--remove-name-section` on each compiler output and checks the exact WASM, JavaScript and declaration bytes, all eight package members and the complete archive. No difference is ignored in the release digest. The CLI comparison shares the compiler and binding provider.

## Mobile diagnostic ZIP

Run the diagnostic staging command above in a trusted, idle workspace. Use only the ZIP path and SHA-256 printed by a successful run. Its name contains the full digest. The ZIP uses sorted entries, fixed dates and permissions and no compression. It contains nine files, including the project license. Older version-named archives may remain on disk.

The staging command checks target/diagnostic before writing. It reuses identical files and rejects conflicting contents, unexpected entries and links. If the diagnostic or SDK changes, stop any local server, review the existing directory and move it intact to a private location outside the served tree before staging again. Preserve any conflicting ZIP for review. Avoid concurrent writers. The checks assume trusted local filesystem access. They do not authenticate the deployment server.

After staging, `npm run test:diagnostic` uses intercepted desktop browser requests and passes each downloaded JSON file to the Python report validator. It reads the local candidate from `dist` by default. CI supplies the archive path through `SDK_ARCHIVE`. The archive digest must match staged metadata. Cases include missing entropy, a silent worker, recovery in the same page and changed build metadata. Test reports are synthetic and do not establish device support.

## Reviewed binding generator

The [0.2.130 release](https://github.com/wasm-bindgen/wasm-bindgen/releases/tag/0.2.130) and [release metadata](https://api.github.com/repos/wasm-bindgen/wasm-bindgen/releases/tags/0.2.130) supplied the macOS ARM64 and Linux x64 musl archives and checksum files. Both archive digests matched their SHA-256 files and the GitHub asset metadata. The [reviewed pins](../scripts/bindgen_release.py) include the complete archive and exact executable member. GitHub hosts both the bytes and these checksums. Independent publisher authentication and source-to-binary reproducibility remain open.

Run `python3 -B scripts/bindgen_release.py aarch64-apple-darwin target/research/wasm-bindgen-0.2.130-aarch64-apple-darwin.tar.gz --report target/sdk-reproducibility.json` for macOS ARM64. The hosted web job stages the Linux CLI in a new runner directory after verification, then checks the two recorded observations against its own platform pin. Review both pins and upstream provenance before a version change.
