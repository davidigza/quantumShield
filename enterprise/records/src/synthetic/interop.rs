//! Test-only transfer of one ephemeral synthetic KEK to a local Node child.
use super::*;
use std::io::Write;
use std::process::{Command, Stdio};

#[test]
fn node_opens_rust_and_rust_opens_node() {
    let ctx = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 3,
        revision: 0x100000004,
        key: KeyRef {
            id: [5; 16],
            version: 6,
        },
    };
    exchange("text", ctx, b"rust to node", b"node to rust");
}

#[test]
fn binary_boundaries_and_full_width_fields() {
    let ctx = Context {
        tenant: std::array::from_fn(|i| i as u8),
        record: std::array::from_fn(|i| 255 - i as u8),
        purpose: 0x80ab_cdef,
        revision: 0xfedc_ba98_7654_3210,
        key: KeyRef {
            id: std::array::from_fn(|i| 128 + i as u8),
            version: 0xfe01_0203,
        },
    };
    exchange("min", ctx, &[0], &[255]);
    let input: Vec<u8> = (0..MAX_RECORD).map(|i| i as u8).collect();
    let expected: Vec<u8> = input.iter().rev().copied().collect();
    exchange("max", ctx, &input, &expected);
}

fn exchange(case: &str, ctx: Context, data: &[u8], expected: &[u8]) {
    let provider = Local::new(ctx.tenant, ctx.key, |_, _| Ok(())).unwrap();
    let envelope = encrypt(&provider, &ctx, data).unwrap();
    // Independent valid wrapping of the very same key and context. Only the
    // content binding distinguishes the two authenticated wrapping blobs.
    let alternate = {
        let key = provider.unwrap(&ctx, &envelope.wrapped).unwrap();
        provider.wrap(&ctx, &key).unwrap()
    };
    let mut child = Command::new("node")
        .arg("tests/peer.mjs")
        .arg(case)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    {
        let mut input = child.stdin.take().unwrap();
        input.write_all(&*provider.secret).unwrap();
        input.write_all(&envelope.wrapped).unwrap();
        input.write_all(&alternate).unwrap();
        input.write_all(&envelope.nonce).unwrap();
        input.write_all(&envelope.ciphertext).unwrap();
    }
    let output = child.wait_with_output().unwrap();
    assert!(output.status.success());
    assert_eq!(output.stdout.len(), 120 + 12 + expected.len() + 16);
    let mut response = Envelope {
        wrapped: output.stdout[..60].to_vec(),
        nonce: output.stdout[120..132].try_into().unwrap(),
        ciphertext: output.stdout[132..].to_vec(),
    };
    let alternate = &output.stdout[60..120];
    assert!(response.wrapped != alternate);
    {
        let first = provider.unwrap(&ctx, &response.wrapped).unwrap();
        let other = provider.unwrap(&ctx, alternate).unwrap();
        assert!(first.as_bytes() == other.as_bytes());
    }
    assert!(decrypt(&provider, &ctx, &response).unwrap().as_slice() == expected);
    response.wrapped.copy_from_slice(alternate);
    assert!(matches!(
        decrypt(&provider, &ctx, &response),
        Err(Error::Rejected)
    ));
}

#[test]
fn exhausted_counter_stops_before_wrap() {
    let ctx = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 3,
        revision: 4,
        key: KeyRef {
            id: [5; 16],
            version: 6,
        },
    };
    let provider = Local::new(ctx.tenant, ctx.key, |_, _| Ok(())).unwrap();
    provider.next.store(u64::MAX, Ordering::Relaxed);
    assert!(matches!(
        encrypt(&provider, &ctx, b"test"),
        Err(Error::Unavailable)
    ));
}
