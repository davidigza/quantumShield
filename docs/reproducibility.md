# Local SDK build comparison

Run from the root with the locked Rust dependencies, initialized npm toolchain and wasm-bindgen matching Cargo.lock available to wasm-pack. Use the same build tools as in [STATUS.md](../STATUS.md). Run the private candidate workflow below. Only use locally built archives. The workflow builds the SDK, demo and separate vector harness, packs to a temporary directory, compares two independent build directories and preserves any different archive already at the destination. It then checks a package consumer, interoperability and lifecycle. Require successful exit of the entire command. The existence of a tarball alone is insufficient.

```sh
npm run candidate
archive=dist/quantumshield-sdk-0.1.0-rc.1.tgz
python3 -B scripts/diagnostic.py "$archive"
npm run test:package -- --browser --candidate-dir=dist
npm run test:browsers
npm run test:diagnostic
npm test
```

Use the [iPhone](iphone.md) or [Android](android.md) procedure for a physical device. These local runs do not publish or sign anything.

The script copies selected sources and manifests into two new temporary directories. It hashes inputs, uses separate Cargo targets and TypeScript outputs, packs twice and compares the SHA-256 digests of the two tgz archives and their eight members including LICENSE. It then verifies the candidate against that evidence and the local distribution files. Both builds share the local host, tool binaries, dependency caches and installed TypeScript. The test makes no cross-host or provenance guarantee. Cargo and npm are set to offline mode. wasm-pack manages its own helper cache.

The output at target/sdk-reproducibility.json contains tool versions and hashes. To recheck against existing evidence, add --verify-only. Run a full comparison again when build inputs, tools, environment or build scripts change. Only selected source/manifests and final files are compared by the quick check. A local manifest can be modified alongside an archive and is not an authenticated attestation.

## Observe the binding generator

On macOS and Linux, first build the SDK with npm run build to populate the wasm-pack cache. Each subsequent reproduction fingerprints installed wasm-bindgen binaries on PATH and in the default or WASM_PACK_CACHE helper directory. Use an absolute cache path. The verifier matches the wasm-pack 0.15.1 child invocation for the copied release module, rechecks the selected executable hash and compares its reported version to Cargo.lock. It retains only version and digest for each build under wasmBindgen. A missing helper, unexpected trace format or inconsistent records fail verification. Review logging changes on upgrades.

A trusted local host and build scripts are assumed. The trace is observational evidence. It cannot prove the origin of a binary or prevent a concurrent replacement. The quick check validates the recorded pair against Cargo.lock without invoking or authenticating the current executable. Regenerate manifests that predate this field with two fresh builds.

## Match selected inputs to a reviewed commit

Use a full commit ID obtained from the review or hosted run. The object must already be present locally. After the two-build comparison, set REVIEWED_COMMIT to the full ID of the reviewed revision. The [previous CI run](https://github.com/davidigza/quantumShield/actions/runs/50490037999) predates the license files and cannot validate the new archive.

```sh
python3 -B scripts/reproduce_sdk.py --verify-only \
  --candidate dist/quantumshield-sdk-0.1.0-rc.1.tgz \
  --expected-sha256 43cd69ddf05ec2ebccdd0a1a1cc2c96af822961809d54027f9553549085658f3 \
  --revision "${REVIEWED_COMMIT:?Set the full reviewed commit ID}"
```

Omit --verify-only for fresh builds. The check compares the exact path set and byte hashes of the selected licenses, manifests, lockfiles, Rust and TypeScript sources with regular Git blobs. It rejects changed line endings and ignores unrelated working tree changes, including review notes. Git replacement objects are disabled for this lookup. The comparison does not authenticate the commit, validate CI results, compare a remote binary, verify the host toolchain or sign an artifact.

The web job checks the selected inputs against GITHUB_SHA and compares the rebuilt archive with the RC1 digest in the workflow. Review that pin against the [candidate evidence](../security/audit/TEST_EVIDENCE.md) independently of CI. A change to the expected bytes requires a new candidate and review of the pin. A workflow change can also change the check itself.

## Mobile diagnostic ZIP

Run the diagnostic staging command above in a trusted, idle workspace. Use only the ZIP path and SHA-256 printed by a successful run. Its name contains the full digest. The ZIP uses sorted entries, fixed dates and permissions and no compression. It contains nine files, including the project license. Older version-named archives may remain on disk.

The staging command checks target/diagnostic before writing. It reuses identical files and rejects conflicting contents, unexpected entries and links. If the diagnostic or SDK changes, stop any local server, review the existing directory and move it intact to a private location outside the served tree before staging again. Preserve any conflicting ZIP for review. Avoid concurrent writers. The checks assume trusted local filesystem access. They do not authenticate the deployment server.
