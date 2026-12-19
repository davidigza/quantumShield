# Messaging host contract · API-01 draft

This proposal covers application messages between two verified devices. The [protocol review](messaging-options.md) leaves the service model, provider, protocol profile and identity policy open for owner approval. RC1 exports none of these interfaces. Group management, session establishment, delivery acknowledgments, streaming and backup require separate decisions.

## Proposed interface

A trusted provider opens an existing session only after matching the local device, authenticated peer, exact approved profile and stored session generation. An identity verifier issues the opaque peer handle after checking the account and device binding, credential validity and revocation policy. Never accept a pasted key or a caller assertion as proof. Recheck trust before each operation and invalidate sessions on identity replacement or device removal.

Rust signature sketch for a statically dispatched provider. The provider defines opaque types with private fields. The plaintext owner exposes a borrowed slice and clears its buffer on drop.

```rust
trait Messaging {
    type Session: Conversation;
    async fn resume(&mut self, peer: &VerifiedPeer, profile: &Profile)
        -> Result<Self::Session, Failure>;
}

trait Conversation {
    async fn send(&mut self, message: &[u8]) -> Result<Vec<u8>, Failure>;
    async fn receive(&mut self, packet: &[u8]) -> Result<Plaintext, Failure>;
    fn dispose(self);
}
```

TypeScript declaration sketch for the same provider. Validate handle identity and lifetime at runtime even for typed callers.

```ts
declare const peerBrand: unique symbol;
declare const profileBrand: unique symbol;
type VerifiedPeer = { readonly [peerBrand]: true };
type Profile = { readonly [profileBrand]: true };
type Failure = "InvalidInput" | "Limit" | "UntrustedPeer" | "UnsupportedProfile"
  | "Rejected" | "Entropy" | "Storage" | "StaleSession" | "Busy" | "Disposed";
type Outcome<T> = { ok: true; value: T } | { ok: false; error: Failure };

interface Messaging {
  resume(peer: VerifiedPeer, profile: Profile): Promise<Outcome<Conversation>>;
}
interface Conversation {
  send(message: Uint8Array): Promise<Outcome<Uint8Array>>;
  receive(packet: Uint8Array): Promise<Outcome<Uint8Array>>;
  dispose(): void;
}
```

Send returns a packet for the host to deliver. Receive releases only authenticated application bytes. Use matching Rust error variants and TypeScript outcomes for expected failures. A runtime crash or rejected worker call leaves commit status uncertain. Reopen from authoritative storage before proceeding.

## Resource and state rules

* Proposed test ceilings per session are 1–65,536 message bytes, 1–131,072 packet bytes, 4 MiB of serialized state, 128 retained skipped keys and one operation in flight. Enforce tighter provider limits. Reject oversized lengths, nesting or state growth before allocation or expensive processing. Set provider-specific parsing and work budgets before implementation. Reject unsupported profiles if those limits cannot be enforced.
* Reject invalid, detached or shared JS views. Check intrinsic lengths before copying, snapshot synchronously before suspension or worker transfer, and recheck in Rust. Never log inputs. The caller owns returned JS arrays and must clear plaintext when finished. Copies and physical erasure remain subject to [SDK lifetime limits](decisions/0002-scoped-sdk.md).
* Keep private keys and secret session state in the provider. Require fallible platform entropy. No caller-supplied seeds or secret export. Map malformed or unauthenticated protocol packets, duplicates and replay failures to Rejected. Preserve provider implicit rejection internally. Keep local policy, storage and resource errors private.
* Serialize access across tabs and workers using a transaction with an expected state revision. Persist protocol progress, replay state and any pending outbound packet atomically before exposing results. On definite failure discard staged changes and release no output. Reject competing calls as Busy and stale writers as StaleSession. After an interrupted commit reconcile stored state and pending delivery before retrying. Never regenerate a committed outbound packet for retransmission. An interrupted receive may lose application delivery. Exactly-once delivery is outside this contract.
* Rust drop and explicit disposal release live resources. JS disposal is idempotent and rejects new operations as Disposed. An already accepted call may finish and must be awaited before final cleanup. Disposal leaves durable state intact. After reload require fresh authentication and resume. Missing, inconsistent or detected rolled-back state requires explicit re-establishment. Storage protection, rollback detection and pending delivery recovery must be demonstrated by the selected backend.

## Migration and acceptance

Keep QS01 experimental. Reject its packets and never import its keys, RC1 shared secrets or prior profile state. Require fresh enrollment for incompatible versions. Never retry under an older profile. No legacy decryption path is proposed.

Before API-02 acceptance record exact provider, independent peer and profile revisions, service configuration, builds and device versions. Use synthetic data only.

| Case | Expected observation |
| --- | --- |
| Rust and browser worker each send to and receive from the independent peer | Byte equality for binary inputs at both message bounds, including after reload |
| Wrong device, expired credential or prekey, revoked device, profile mismatch | No session or output, no fallback |
| Modified, truncated, replayed and reordered packets | Reject invalid packets without output or partial commits. Accept valid reordering only within the approved profile window |
| Zero, maximum and maximum plus one lengths, excessive state, detached views | Reject invalid inputs before unbounded work. Exercise exact ceilings with provider fixtures |
| Entropy failure, concurrent tabs, interrupted writes, worker exit, storage loss | Single winning revision at most, recovery from committed state or explicit re-establishment |
| Dispose twice in JS, dispose during a call, stale handles after reload | No new operation on retired handles, release in-flight resources after completion |

These are proposed acceptance cases. No implementation or interoperability result is implied.
