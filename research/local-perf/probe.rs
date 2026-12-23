#![forbid(unsafe_code)]
use quantumshield_records::{
    Context, DataKey, Error, KeyProvider, KeyRef, decrypt, encrypt, synthetic::Local,
};
use std::{cell::Cell, time::Instant};

struct Meter<P>(P, Cell<u128>);
impl<P: KeyProvider> KeyProvider for Meter<P> {
    fn wrap(&self, c: &Context, k: &DataKey) -> Result<Vec<u8>, Error> {
        let t = Instant::now();
        let r = self.0.wrap(c, k);
        self.1.set(t.elapsed().as_nanos());
        r
    }
    fn unwrap(&self, c: &Context, b: &[u8]) -> Result<DataKey, Error> {
        let t = Instant::now();
        let r = self.0.unwrap(c, b);
        self.1.set(t.elapsed().as_nanos());
        r
    }
}
fn main() {
    let mut args = std::env::args().skip(1);
    let n: usize = args.next().unwrap().parse().unwrap();
    let count: u64 = args.next().unwrap().parse().unwrap();
    let data = vec![42; n];
    let mut c = Context {
        tenant: [1; 16],
        record: [2; 16],
        purpose: 3,
        revision: 1,
        key: KeyRef {
            id: [4; 16],
            version: 1,
        },
    };
    let p = Meter(
        Local::new(c.tenant, c.key, |_, _| Ok(())).unwrap(),
        Cell::new(0),
    );
    for rev in 1..=count {
        c.revision = rev;
        let t = Instant::now();
        let e = encrypt(&p, &c, &data).unwrap();
        let enc = t.elapsed().as_nanos();
        let wrap = p.1.replace(0);
        let t = Instant::now();
        let plain = decrypt(&p, &c, &e).unwrap();
        let dec = t.elapsed().as_nanos();
        let unwrap = p.1.replace(0);
        assert_eq!(plain.as_slice(), data);
        println!(
            "{} {} {} {} {} {}",
            enc,
            wrap,
            enc - wrap,
            dec,
            unwrap,
            dec - unwrap
        );
    }
}
