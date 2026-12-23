# Verified ML-KEM-768 initialization

PQ-05 is a private integration example for the RC3 WASM asset. Use synthetic data. Keep the loader, application, SDK wrapper and generated JS glue in a trusted, reviewed build. Serve the exact extracted SDK member `dist/wasm/quantumshield_web_bg.wasm` at the same origin path `/kem.wasm` over HTTPS with status 200 and media type `application/wasm`. The loader omits credentials and rejects redirects.

Install the reviewed private SDK in your application and copy loader.ts into the client sources. Use the same entry in each isolated page and dedicated worker. Make this the **only** initialization path in each realm from startup. The SDK caches its first initialization. Checking an asset later cannot establish the identity of an already running WASM module. Never recover from an error by invoking the default loader.

```ts
import { verifiedKem } from './loader.js';

const kem = await verifiedKem();
await kem.withKeyPair(async pair => {
  // Use the short-lived pair only inside this callback.
  if (pair.publicKey().length !== 1184) throw Error('Unexpected public key size');
});
```

The loader reads the decoded stream into one fixed 53,994-byte buffer, rejecting overflow and truncation. Browser networking and decompression allocations are outside this bound. A 15-second abort timer covers fetching and reading while the event loop runs. It cannot interrupt synchronous work or guarantee elapsed time when suspended. Concurrent calls share a promise. A failed initialization clears the promise for an explicit retry. The trusted SHA-256 pin comes from RC3_FILES in scripts/reproduce_sdk.py. Change it and the size only after separately verifying a reviewed replacement build. Never obtain a replacement pin from the asset endpoint at runtime.

The digest check covers the WASM bytes only. A compromised application can replace this check. It cannot authenticate a recipient, protect retained JS copies or provide key custody, sender identity or replay controls. The SDK requires working browser entropy. A full-size modified ciphertext may return an implicit rejection secret. Successful decapsulation does not establish authorization.

## Reproduce

From the repository root with existing SDK RC3 dist files, project tools and local Playwright engines installed, run

```sh
node_modules/.bin/tsc -p examples/verified-kem
PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" node examples/verified-kem/test.mjs
```

The test bundles the real local SDK, intercepts requests in memory, and rejects other URLs. Both page and worker must reject a same-size modification, a short response and an oversized response before instantiation. Two simultaneous calls then share one verified initialization and complete a local scoped agreement. No key material leaves the realm. These checks cover desktop engines only.
