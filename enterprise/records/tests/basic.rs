use quantumshield_records::{Context, KeyRef, decrypt, encrypt, synthetic::Local};

#[test]
fn round_trip() {
    let context = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 3,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let provider = Local::new(context.tenant, context.key, |_, _| Ok(())).unwrap();
    let data = b"synthetic record";
    let encrypted = encrypt(&provider, &context, data).unwrap();
    let decrypted = decrypt(&provider, &context, &encrypted).unwrap();
    assert!(decrypted.as_slice() == data);
}
