pub fn es_primo(n: u8) -> bool {
    if n < 2 {
        return false;
    }

    let mut divisor: u8 = 2;

    while (u16::from(divisor) * u16::from(divisor)) <= u16::from(n) {
        if n % divisor == 0 {
            return false;
        }

        divisor += 1;
    }

    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cero_no_es_primo() {
        assert!(!es_primo(0));
    }

    #[test]
    fn uno_no_es_primo() {
        assert!(!es_primo(1));
    }

    #[test]
    fn dos_es_primo() {
        assert!(es_primo(2));
    }

    #[test]
    fn numero_par_compuesto() {
        assert!(!es_primo(8));
    }

    #[test]
    fn primo_impar() {
        assert!(es_primo(29));
    }

    #[test]
    fn cuadrado_de_primo() {
        assert!(!es_primo(49));
    }

    #[test]
    fn primo_cercano_al_limite() {
        assert!(es_primo(251));
    }

    #[test]
    fn valor_maximo_u8() {
        assert!(!es_primo(255));
    }
}
