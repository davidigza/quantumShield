//! Public ACVP fixtures. Expanded key encoding exists only for this test.
#![allow(deprecated)]
use ml_kem::{
    Decapsulate, ExpandedKeyEncoding, KeyExport,
    ml_kem_768::{DecapsulationKey, EncapsulationKey},
};
use quantumshield_core::kem::PublicKey;

fn bytes(s: &str) -> Vec<u8> {
    s.as_bytes()
        .as_chunks::<2>()
        .0
        .iter()
        .map(|p| u8::from_str_radix(std::str::from_utf8(p).unwrap(), 16).unwrap())
        .collect()
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
pub fn nist_acvp_768() {
    let mut counts = [0; 5];
    for line in include_str!("../../../test-vectors/ml-kem-768.txt").lines() {
        let v: Vec<_> = line.split_whitespace().collect();
        let data = bytes(v[2]);
        match v[0] {
            "keyGen" => {
                let seed = [data, bytes(v[3])].concat();
                let dk = DecapsulationKey::from_seed(seed.as_slice().try_into().unwrap());
                assert_eq!(dk.encapsulation_key().to_bytes().as_slice(), bytes(v[4]));
                assert_eq!(dk.to_expanded_bytes().as_slice(), bytes(v[5]));
                counts[0] += 1;
            }
            "encapsulation" => {
                let ek = EncapsulationKey::new(data.as_slice().try_into().unwrap()).unwrap();
                let (ct, k) =
                    ek.encapsulate_deterministic(bytes(v[3]).as_slice().try_into().unwrap());
                assert_eq!(ct.as_slice(), bytes(v[4]));
                assert_eq!(k.as_slice(), bytes(v[5]));
                counts[1] += 1;
            }
            "decapsulation" => {
                let dk =
                    DecapsulationKey::from_expanded(data.as_slice().try_into().unwrap()).unwrap();
                let k = dk.decapsulate(bytes(v[3]).as_slice().try_into().unwrap());
                assert_eq!(k.as_slice(), bytes(v[4]));
                counts[2] += 1;
            }
            "decapsulationKeyCheck" => {
                assert_eq!(
                    DecapsulationKey::from_expanded(data.as_slice().try_into().unwrap()).is_ok(),
                    v[3] == "true"
                );
                counts[3] += 1;
            }
            "encapsulationKeyCheck" => {
                assert_eq!(PublicKey::try_from(data.as_slice()).is_ok(), v[3] == "true");
                counts[4] += 1;
            }
            _ => panic!("unknown vector group"),
        }
    }
    assert_eq!(counts, [25, 25, 10, 10, 10]);
}
