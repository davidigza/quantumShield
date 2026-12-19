# Local SDK build comparison

Run from the root with the locked Rust dependencies, initialized npm toolchain and wasm-bindgen matching Cargo.lock available to wasm-pack. Use the same build tools as in [STATUS.md](../STATUS.md). Build the SDK and the npm package first. Never pass a third-party tarball to this local build check.

```sh
npm run build
mkdir -p dist
(cd packages/sdk && npm pack --offline --ignore-scripts --pack-destination ../../dist)
python3 -B scripts/test_reproduce_sdk.py
python3 -B scripts/reproduce_sdk.py --candidate dist/quantumshield-sdk-0.1.0-experimental.2.tgz
```

The script copies selected sources and manifests into two new temporary directories. It hashes inputs, uses separate Cargo targets and TypeScript outputs, packs twice and compares the SHA-256 digests of the two tgz archives and their seven members. It then verifies the candidate against that evidence and the local distribution files. Both builds share the local host, tool binaries, dependency caches and installed TypeScript. The test makes no cross-host or provenance guarantee. Cargo and npm are set to offline mode. wasm-pack manages its own helper cache.

The output at target/sdk-reproducibility.json contains tool versions and hashes. To recheck against existing evidence, add --verify-only. Run a full comparison again when build inputs, tools, environment or build scripts change. Only selected source/manifests and final files are compared by the quick check. A local manifest can be modified alongside an archive and is not an authenticated attestation.
