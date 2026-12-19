pub mod hash;
pub mod modular;
pub mod primos;
pub mod aes;

pub fn xor_bytes(data: &[u8], key: u8) -> Vec<u8> {
    data.iter().map(|&byte| byte ^ key).collect()
}

pub fn espacio_claves(bits: u32) -> Option<u64> {
    2u64.checked_pow(bits)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn espacio_claves_de_cero_bits() {
        assert_eq!(espacio_claves(0), Some(1));
    }

    #[test]
    fn espacio_claves_de_un_byte() {
        assert_eq!(espacio_claves(8), Some(256));
    }

    #[test]
    fn espacio_claves_de_63_bits_cabe_en_u64() {
        assert_eq!(espacio_claves(63), Some(1u64 << 63));
    }

    #[test]
    fn espacio_claves_de_64_bits_supera_u64() {
        assert_eq!(espacio_claves(64), None);
    }

    #[test]
    fn test_xor_encryption() {
        let message = b"QuantumShield";
        let key = 173;

        let encrypted = xor_bytes(message, key);
        let decrypted = xor_bytes(&encrypted, key);

        assert_ne!(encrypted.as_slice(), message);
        assert_eq!(decrypted.as_slice(), message);
    }

    #[test]
    fn test_xor_known_value() {
        assert_eq!(65u8 ^ 173u8, 236u8);
    }

    #[test]
    fn test_empty_message() {
        assert!(xor_bytes(b"", 173).is_empty());
    }
}
