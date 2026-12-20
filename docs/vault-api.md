# Local vault contract · VAULT-03 draft

Internal proposal only. No public SDK export, wire format, recovery service or platform adapter. This contract protects local application records. Keep [messaging](messaging-api.md), KEM handles and QS01 outside this namespace. Read the [threat model](vault-threat-model.md) and [platform limits](vault-platforms.md) first.

## Authorization boundary

The trusted host supplies an opaque verified account capability. It cannot be constructed from an identifier. A vault instance is bound to one account, provider, policy version and generation. Only the provider can mint or validate a handle. Never serialize handles, send them to workers, accept structural lookalikes or use them across accounts. Runtime checks are mandatory in both languages.

A policy is a pre-reviewed immutable profile selected by the host. The profile registry must specify verification modality, hardware requirement for the KEK, hardware enforcement of authorization, permitted DEK exposure, enrollment invalidation events and rollback requirements. Every operation requires fresh authorization. Match all required capabilities before provisioning and on use. Reject unknown or weaker combinations as Unsupported. No generic browser profile is approved. A presentation string, prompt success or assertion supplied by the app carries no authority.

## Proposed shapes

Rust uses static dispatch. Futures may run on a local executor and carry no Send requirement. A multithreaded adapter must specify separate scheduling guarantees. Associated types below are opaque provider-owned values. The object ID is public metadata scoped to the verified account. The provider owns encrypted persistence and atomic revision checks. Zero denotes create-only. Reads and replacements require an exact nonzero revision.

```rust
pub type ObjectId = [u8; 16];

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    Unsupported, Unavailable, InvalidInput, Cancelled, Expired, Denied,
    Invalidated, Stale, Busy, Disposed, Rejected, Entropy, Storage,
}

pub trait Vault {
    type Account;
    type Profile;
    type Handle;
    type Cancellation;
    type Plaintext: AsRef<[u8]>;

    fn enroll(&self, account: &Self::Account, profile: &Self::Profile,
        cancel: &Self::Cancellation) -> impl Future<Output = Result<Self::Handle, Failure>>;
    fn resume(&self, account: &Self::Account, profile: &Self::Profile,
        cancel: &Self::Cancellation) -> impl Future<Output = Result<Self::Handle, Failure>>;
    fn seal(&self, handle: &Self::Handle, object: ObjectId, expected: u64,
        plaintext: &[u8], cancel: &Self::Cancellation) -> impl Future<Output = Result<u64, Failure>>;
    fn open(&self, handle: &Self::Handle, object: ObjectId, expected: u64,
        cancel: &Self::Cancellation) -> impl Future<Output = Result<Self::Plaintext, Failure>>;
    fn revoke(&self, handle: &Self::Handle,
        cancel: &Self::Cancellation) -> impl Future<Output = Result<(), Failure>>;
    fn dispose(&self, handle: &Self::Handle);
}
```

TypeScript uses the same failures as explicit result codes. Hidden brands prevent accidental handle mixing. Implementations must still check live object identity. The caller must clear the returned plaintext after use. Rust plaintext owners must clear their buffer on drop and omit secret-bearing Debug, serialization and clone implementations.

```ts
declare const brand: unique symbol;
type Capability<K extends string> = { readonly [brand]: K };
type Account = Capability<"account">;
type Profile = Capability<"profile">;
type Handle = Capability<"vault">;
type Failure = "Unsupported" | "Unavailable" | "InvalidInput" | "Cancelled"
  | "Expired" | "Denied" | "Invalidated" | "Stale" | "Busy" | "Disposed"
  | "Rejected" | "Entropy" | "Storage";
type Outcome<T> = Promise<{ ok: true; value: T } | { ok: false; code: Failure }>;
interface Vault {
  enroll(account: Account, profile: Profile, signal: AbortSignal): Outcome<Handle>;
  resume(account: Account, profile: Profile, signal: AbortSignal): Outcome<Handle>;
  seal(handle: Handle, object: Uint8Array, expected: bigint,
       plaintext: Uint8Array, signal: AbortSignal): Outcome<bigint>;
  open(handle: Handle, object: Uint8Array, expected: bigint,
       signal: AbortSignal): Outcome<Uint8Array>;
  revoke(handle: Handle, signal: AbortSignal): Outcome<void>;
  dispose(handle: Handle): void;
}
```

## Limits and failure mapping

These are proposed pilot test limits. No production guarantee follows. Use an exact 16-byte object ID and unsigned 64-bit revisions in both runtimes. Reject negative, overflowing or non-integer values. Never wrap a revision. Seal accepts 1–65,536 bytes. Cap each stored record at 131,072 bytes including all metadata. Reject excessive lengths before allocation, OS prompts or key access. Snapshot bounded caller input before the first suspension. Reject detached or shared buffers. Clear provider-owned temporary buffers on every exit. The caller owns its original input and released plaintext. No raw KEK, DEK or biometric data crosses this interface.

| Rust variant and TypeScript code | Required behavior |
| --- | --- |
| Unsupported / Unavailable | Policy cannot be met / required service temporarily unavailable. Never retry under a weaker policy. |
| InvalidInput / Rejected | Invalid public API shape / record unavailable, malformed or unauthentic. Collapse record-dependent errors. |
| Cancelled / Expired / Denied | Abort or prompt cancellation / elapsed deadline / failed user verification. Consume the pending request. |
| Invalidated / Stale | Revoked key or invalid enrollment / changed account, policy generation or trusted revision. No implicit reprovisioning. |
| Busy / Disposed | One pending operation per vault / permanently closed local handle. Reject additional requests immediately. |
| Entropy / Storage | Randomness unavailable / persistence failure. Abort before release. If commit status is indeterminate, reconcile the durable revision before retrying. |

Never return OS exception strings or secret-dependent diagnostics. The provider binds each request to the operation, verified account, handle generation, object, expected revision and immutable input. Use a provider-owned monotonic deadline of 60 seconds from request acceptance, with no reuse window. Recheck at completion. Cancellation, disposal, expiry, account change and revocation suppress a pending result if they win before the single atomic release or commit point. Ignore duplicate or delayed callbacks. Dropping a Rust future cancels pending work. A completed release cannot be recalled.

Dispose closes only the local capability and is idempotent. Revoke requires fresh authorization, invalidates the entire generation and persists retirement across restart. Serialize competing processes through a trusted transaction boundary. After a successful write, return only the new revision. Untrusted storage alone cannot establish freshness. Reject profiles needing rollback protection without a separate trusted anchor.

## Recovery and pilot gate

Resume opens only an existing matching enrollment. If the device or KEK is lost, old records may be inaccessible. Require explicit confirmation outside this interface before new enrollment. Provision fresh independent keys in a separate generation. Preserve inaccessible records according to the owner's retention policy. No automatic escrow, silent reset, key import or recovery from a biometric match. Any recovery principal requires a separate proposal and approval.

Before implementation obtain owner approval of platform, public scope, storage profile and recovery policy. Exercise [platform cases](vault-platforms.md#required-physical-evidence-before-any-support-claim) plus boundary sizes, zero and maximum revisions, a forged handle, expired callbacks at the deadline, restart after revocation and concurrent writes. Require matching failures across runtimes and no unauthorized release. A type check cannot validate these runtime properties.
