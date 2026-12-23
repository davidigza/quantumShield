# QuantumShield

QuantumShield first-party code is licensed under the [Apache License 2.0](LICENSE). Third-party dependencies and external fixtures retain their own terms. See [private security reporting](SECURITY.md).

The [product objective](docs/decisions/0005-product.md) is a portable post-quantum Rust library for browsers via WebAssembly, with a simple JavaScript and TypeScript API and interoperable backends. Banking reliability is a qualification target. The core must work without mandatory external services.

The banking integration experiment covers [enterprise record protection](enterprise/README.md) with organization-managed keys and a trusted native backend. It is an isolated experiment for synthetic data. The authenticated web client contract, provider policy and experimental record format are separate from the KEM SDK.

## Frontend integration

Start with the [private frontend package](packages/frontend/README.md) for text, JSON, bytes, device enrollment and authorized server reads. [ADR 4](docs/decisions/0004-frontend.md) separates classical device encryption from managed record custody and the portable KEM.

## Existing KEM SDK

Experimental ML-KEM-768 for Rust, WebAssembly and TypeScript. This component establishes a shared secret. It does not encrypt a file, authenticate a sender or confirm that a ciphertext was valid. Use synthetic data only. No production release, external audit or certification exists.

[Status and test evidence](STATUS.md) · [Architecture](ARCHITECTURE.md) · [Threat model](THREAT_MODEL.md) · [Security](SECURITY.md) · [Roadmap](ROADMAP.md) · [Provider review](research/providers.md) · [Dependency checks](security/README.md) · [Reproducibility](docs/reproducibility.md) · [Migration](CHANGELOG.md)

## Private candidate

The local SDK 0.1.0-rc.3 is for internal evaluation. Its WASM omits debug names for reproducibility. Stack traces may show function indices. [Build and compare the candidate](docs/reproducibility.md), [check Safari on iPhone](docs/iphone.md) and review the [independent assessment brief](security/audit/README.md). No external assessment has been completed.

## Local verification

Use Rust 1.100.1 with rustfmt, Clippy and the wasm32-unknown-unknown target, wasm-pack 0.15.1, Node 24.22.0, npm 11 and Chrome. Install dependencies from the lockfile. Playwright browser binaries are also needed for the engine suite. The following commands use a workspace-local cache on macOS or Linux.

```sh
npm ci --no-audit --ignore-scripts
export PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers"
node node_modules/playwright/cli.js install chromium firefox webkit
cargo fmt --all --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo clippy --locked --workspace --all-targets --all-features -- -D warnings
cargo clippy --locked --workspace --target wasm32-unknown-unknown -- -D warnings
cargo clippy --locked --workspace --target wasm32-unknown-unknown --all-features -- -D warnings
RUSTDOCFLAGS="-D warnings" cargo doc --locked --workspace --no-deps
RUSTDOCFLAGS="-D warnings" cargo doc --locked --workspace --no-deps --all-features
cargo test --locked -p quantumshield-core
cargo test --locked --workspace
cargo test --locked --workspace --all-features
cargo build --locked -p quantumshield-core --target wasm32-unknown-unknown
cargo build --locked --workspace --target wasm32-unknown-unknown
npm run build
npm run build:vectors
npm run test:kem
npm run test:browsers
npm run test:package
npm run test:lifecycle
npm test
```

The browser suite uses local pipes, a temporary loopback HTTP server, the test-only ACVP build and ephemeral test secrets. Run on a trusted host. The last command checks the separate QS01 demo in Chrome. See the [RC3 measurements](benchmarks/rc3.md) and [historical baselines](benchmarks/README.md).

For an already prepared RC3 checkout, [replay the local candidate checks](docs/reproducibility.md#replay-a-prepared-local-candidate) with `python3 -B scripts/replay.py`.

## Native integration

Use a local path dependency on crates/core. The default build provides quantumshield_core::kem. Generate API docs with `cargo doc --locked --workspace --no-deps`.

```rust
use quantumshield_core::{Error, kem::{KeyPair, PublicKey}};

fn example() -> Result<(), Error> {
    let receiver = KeyPair::generate()?;
    let encoded = receiver.public_key();
    let peer = PublicKey::try_from(encoded.as_slice())?;
    let (ciphertext, sent) = peer.encapsulate()?;
    let received = receiver.decapsulate(&ciphertext)?;
    // Local agreement check with synthetic data only.
    assert!(sent.as_bytes() == received.as_bytes());
    Ok(())
}
```

The API implements raw [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) encodings. The public key is 1184 bytes and requires separate identity verification. The ciphertext is 1088 bytes. The secret is 32 bytes. There is no framing, negotiation or fallback. Invalid public key encodings return InvalidKey. Wrong ciphertext lengths return InvalidMessage. Reported entropy failures return Randomness. A corrupted full-length ciphertext can return an unrelated secret through implicit rejection. Never treat successful decapsulation as authentication.

## TypeScript and JavaScript

For a browser page or worker, start with the [verified RC3 loader](examples/verified-kem/README.md). It checks a bounded WASM response against the trusted archive pin before the first initialization in that realm. Use it consistently in place of the default initializer. See [authenticated protocol options](research/pq-profiles.md) for the separate identity and delivery requirements.

After building, run `cd packages/sdk && npm pack` and install the generated tgz in a consumer. The SDK is private and ESM-only. Browser and module worker entry points use the same interface. Serve the adjacent WASM file over HTTPS or localhost as application/wasm. Ensure the bundler preserves its URL. Only allow trusted module bytes and scripts. Account for the CSP rules for WASM compilation and worker loading.

```ts
import { initializeKem } from '@quantumshield/sdk';

const kem = await initializeKem();
await kem.withKeyPair(receiver =>
  kem.withEncapsulation(receiver.publicKey(), ({ciphertext, sharedSecret}) =>
    receiver.withDecapsulation(ciphertext, received => {
      // Local agreement check with synthetic data only.
      if (!received.every((byte, i) => byte === sharedSecret[i])) {
        throw new Error('Agreement failed');
      }
    })));
```

Each scoped helper awaits its callback and releases its key or clears its borrowed secret on completion, including failure. Await all work inside the callback. Never transfer, detach, copy or return borrowed secret buffers. Copies are outside the cleanup boundary. Calls that never settle keep the resource live. For manual ownership use `generateKeyPair()`, `encapsulate()` and `decapsulate()`. Call `dispose()` on the key and `fill(0)` on both secret arrays in finally blocks. See [SDK lifecycle decision](docs/decisions/0002-scoped-sdk.md).

For Node, replace the initialization with a local module load.

```ts
import { readFile } from 'node:fs/promises';
import { initializeKem } from '@quantumshield/sdk';

const url = new URL(import.meta.resolve('@quantumshield/sdk/module.wasm'));
const kem = await initializeKem(new Uint8Array(await readFile(url)));
```

Initialization is shared per module instance. The first call selects the module. Initialization failures reject the promise. Raw KEM calls are synchronous and can throw. The scoped helpers return promises. The SDK checks Uint8Array lengths before crossing into WASM. Prefer ordinary, exclusively owned arrays. For views over SharedArrayBuffer the caller must prevent all concurrent writes during the synchronous copy. This copy has no atomicity guarantee. The shared input tests cover synchronized public data only. Use a dedicated module worker for batches and keep its key there. See the [worker smoke test](tests/worker.mjs) and the [installed Vite consumer](tests/package.mjs). The latter uses worker.format set to es and a non-root base URL. No private-key export is available. The private key remains in WASM until disposal or eventual collection. Returned secrets enter JS memory. Explicit clearing is best effort. Neither garbage collection nor disposal guarantees complete erasure.

## Previous prototype

The unpublished QS01 encrypt/decrypt API is excluded from default builds. See [ADR 1](docs/decisions/0001-kem.md). The old SDK entry point initialize is absent from the experimental package. Run `npm run dev` after building to exercise the separate demo. Rust demo users can explicitly enable qs01-demo. Demo keys are ephemeral. Reloading loses access to past messages.

QS01 concatenates ASCII QS01, a 1088-byte ML-KEM-768 encapsulation, a fresh 12-byte nonce, AES-256-GCM ciphertext of up to 16 MiB and a 16-byte tag. The first 1104 bytes are associated data. It uses the shared key directly for one message. The UI represents public keys and packets in Base64. This format is proprietary and unaudited. No production support or migration guarantee applies.
