
pub fn xor_bytes(data: &[u8], key: u8) -> Vec<u8> {
    data.iter()
        .map(|&byte| byte ^ key)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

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
