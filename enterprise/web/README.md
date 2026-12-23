# Enterprise web boundary · BANK-05

Private TypeScript experiment for synthetic records. The browser requests a read, a write or a receipt. The authenticated bank backend owns record encryption, resolves tenant, purpose, revision and key from trusted state, checks access on every operation and commits writes atomically. See [ADR 3](../../docs/decisions/0003-enterprise.md). This client contains no SDK import, network implementation or credential configuration.

Inject an authenticated function already bound to one opaque session. Create a new client after an identity change. Use nonzero opaque record IDs encoded as 32 lowercase hex characters. The transport must enforce size limits before materializing responses and authenticate the remote service. It must not retain, transfer or mutate the borrowed write buffer. Reads accept 1–1,048,576 bytes as an ordinary nonshared Uint8Array. Writes snapshot the same range before suspension and clear their copy when the request settles.

Pass `null` explicitly to create a record. For an edit, keep the exact revision returned with the bytes being edited. The transport sends `expected` as null or a canonical decimal string from 1 through 18446744073709551615. Never convert revisions through JavaScript Number. Reject missing preconditions at the host. A revision is a comparison value only. Authenticate and authorize before revealing conflicts. Never select keys, tenants or permissions from it. Compare against trusted state and enforce the full context again at commit.

```ts
const opened = await client.read(id);
if (opened.ok) {
  const { bytes, revision } = opened.value;
  try {
    editInPlace(bytes);
    const saved = await client.write(id, bytes, revision);
    if (!saved.ok) handleFailure(saved.error);
  } finally {
    bytes.fill(0);
  }
}
```

## Reconciling an uncertain write

Before calling `client.writeTracked(id, bytes, expected, operation)`, retain a fresh, unique, nonzero operation ID encoded as 32 lowercase hex characters. The request uses action `writeTracked` with record, bytes, expected and operation. Never reuse the ID. The host must authorize the request, reject duplicate IDs and persist the receipt atomically with the record. Scope receipts to the authenticated tenant, principal, record and operation. An operation ID confers no authority.

After an uncertain outcome, call `client.receipt(id, operation)` under an authorized session. The request contains only action `receipt`, record and operation. Success returns the decimal revision committed by that operation, even if a later edit has superseded it. An unknown, pending or expired receipt remains Indeterminate. Never infer an abort from absence or resubmit automatically. The original `write` method has no receipt.

Every reply to `writeTracked` or `receipt` must include the matching operation in addition to the fields below. A tracked write uses the same statuses as a write. Receipt lookups support Denied, Unavailable and Indeterminate.

| Transport reply | Exact fields |
| --- | --- |
| Success | Matching action and record, status 'OK', bytes and revision for reads, revision alone for receipts |
| Authorization denied before release or commit | Matching action and record, status 'Denied' |
| Read or receipt outage | Matching action and record, status 'Unavailable' |
| Unresolved receipt | Matching action and record, status 'Indeterminate' |
| Write outcome | Matching action and record, status 'Conflict', 'Aborted' or 'Indeterminate' |

Report write success only after durable commit. Conflict means the trusted context changed. Reload and reauthorize before preparing a replacement. Aborted means the host can prove the write did not commit. The client treats lost or malformed acknowledgements, ambiguous outages and disposal while awaiting a write as Indeterminate. It never retries. Reconcile against the bank's authoritative operation history before submitting again. A revision alone cannot identify the winning writer. The client has no operation ledger. The host must enforce preconditions across sessions. Never silently substitute the latest revision when retrying an old edit.

Use plain objects with own data properties. Never include error details, credentials or provider metadata. The transport owns its original response and cleanup. The caller must clear the returned plaintext copy and its original write input. A compromised page can see these bytes. Clearing is best effort.

## Deadlines and disposal

`records(transport, timeoutMs)` accepts a positive integer from 1 through 2,147,483,647 milliseconds. The default is 30,000. Invalid configuration throws RangeError. Each request receives its own AbortSignal as the second transport argument. Forward it to the underlying operation. Stop using borrowed bytes immediately upon abort. Enforce server deadlines and clean up transport-owned buffers independently.

One operation can be pending per client. On expiry the client signals cancellation and settles locally even if the transport never responds. Reads and receipt lookups return Unavailable. Submitted writes return Indeterminate and require reconciliation. A late reply cannot resolve a later request. The client checks the deadline and session before decoding and again before settling the public promise. If cancellation occurs during validation, it clears any discarded read copy. The client clears its temporary write copy before the caller receives the result. A deadline cannot revoke data already delivered to the caller.

`dispose()` closes the client and signals cancellation of any pending request. Outstanding reads and receipt lookups return Disposed. Submitted writes remain uncertain. Neither cancellation nor local disposal rolls back a remote commit. JavaScript timers can be delayed by page suspension or blocked execution. The local deadline cannot forcibly stop a transport that ignores cancellation.

Run from the repository root with installed project tools.

```sh
node_modules/.bin/tsc -p enterprise/web
node enterprise/web/test.mjs
```

These focused tests use a fake Node transport. Run `sh enterprise/check.sh` from the root for the separate synthetic Rust bridge in Node and desktop browsers. No remote identity, hardware or physical mobile behavior is established.
