# BANK-41 · offline qualification notes

2026-12-23, baseline 4b4f57a. Research only. No record format, SDK, dependency or provider change. This review uses the cached project evidence in [BANK-09](../bank-formats.md), [BANK-10](../bank-pq.md) and [STD-01](../kem-guidance.md). Source links identify the references for revalidation. No online errata, maintenance or advisory refresh was performed.

## Streaming files

Neither Cargo lockfile nor the npm lockfile lists Tink or sodium. [Tink AES-GCM-HKDF Streaming](https://developers.google.com/tink/streaming-aead/aes_gcm_hkdf_streaming) is the closer AES candidate. The existing per-record AES-GCM library does not implement that file profile. [Secretstream](https://doc.libsodium.org/secret-key_cryptography/secretstream) would change cipher policy and needs framing and final-tag enforcement. Neither has a qualified local Rust implementation and independent peer here. No stream prototype or file measurements.

Resume with an approved maintained implementation, peer and atomic storage contract. Verify both directions with agreed vectors. Bound segment count, staging disk and total length. Compare peak memory at increasing file sizes with fixed chunk size. Test empty input, truncated header, missing or partial final segment, reordered or duplicate chunks, appended bytes, wrong context, cancellation, disk failure and restart. Require an unchanged destination and no published partial output on every failure, then a successful atomic switch only after final authentication and a fresh revision check.

## Key establishment

[Final FIPS 203 §7](https://csrc.nist.gov/pubs/fips/203/final) and [SP 800-227 §§3–4](https://csrc.nist.gov/pubs/sp/800/227/final) underpin the existing primitive trial. See STD-01 for the earlier potential-update review. From the repository root with existing SDK and ACVP WASM artifacts:

```sh
CARGO_TARGET_DIR=target/bank41 cargo test --frozen -p quantumshield-core --test acvp
CARGO_NET_OFFLINE=true CARGO_TARGET_DIR=target/bank41 node tests/interop.mjs
```

Both exited zero. Native and WASM passed 80 ACVP cases each. Native Rust and Node OpenSSL exchanged ML-KEM-768 in both directions. Node Web Crypto is another API on the same host. The SDK check in tests/check.mjs exercises implicit rejection. A same-length altered ciphertext yields secret material, so application acceptance requires the selected protocol's authentication check. No bank transport was exercised. Require a reviewed authenticated protocol, identity service, endpoint policy and independent protocol peer under BANK-10. Then test wrong identity, altered transcript, downgrade, missing authentication, retired credentials and migration without fallback. Keep KEM outputs separate from storage keys.

## Signature capability probe

[Final FIPS 204 §§5.2–5.3](https://csrc.nist.gov/pubs/fips/204/final) concerns signing and verification. The following isolated probe passed on Node v24.22.0 with OpenSSL 3.5.8. The Web Crypto API emitted an experimental warning. It exercises two APIs of one provider with ephemeral keys and arbitrary synthetic bytes.

```sh
node --input-type=module <<'JS'
import {generateKeyPairSync,sign,verify} from 'node:crypto';
import assert from 'node:assert/strict';
const {publicKey, privateKey}=generateKeyPairSync('ml-dsa-65');
const msg=Buffer.from('synthetic approval');
const sig=sign(null,msg,privateKey);
const peer=await crypto.subtle.importKey('spki',publicKey.export({format:'der',type:'spki'}),'ML-DSA-65',false,['verify']);
assert(await crypto.subtle.verify('ML-DSA-65',peer,sig,msg));
assert(!verify(null,msg,generateKeyPairSync('ml-dsa-65').publicKey,sig));
msg[0]^=1;
assert(!verify(null,msg,publicKey,sig));
msg[0]^=1;
sig[0]^=1;
assert(!await crypto.subtle.verify('ML-DSA-65',peer,sig,msg));
JS
```

No ML-DSA vectors in test-vectors or qualified second implementation in the project. Require a reviewed canonical signed action, signer authority, revocation and time policy, retention and migration decisions. Before integration, pin official vectors, verify across independent implementations in both directions and reject substituted tenant, purpose, revision, content commitment, unauthorized signer and absent required signatures. No signed record profile was implemented.
