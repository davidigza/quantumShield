pub fn suma_mod(a: u8, b: u8, m: u8) -> Option<u8> {
    if m == 0 {
        return None;
    }

    let suma = u16::from(a) + u16::from(b);

    let resultado = suma % u16::from(m);

    Some(resultado as u8)
}

#[cfg(test)]
mod tests {
    use super::suma_mod;

    #[test]
    fn suma_mayor_que_255_con_residuo_cero() {
        assert_eq!(suma_mod(200, 100, 50), Some(0));
    }

     #[test]
    fn suma_sencilla() {
        assert_eq!(suma_mod(2, 3, 8), Some(5));
    }
      #[test]
    fn vuelta_completa() {
        assert_eq!(suma_mod(7, 1, 8), Some(0));
    }
      #[test]
    fn desbordamiento_intermedio() {
        assert_eq!(suma_mod(250, 10, 7), Some(1));
    }
      #[test]
    fn modulo_cero() {
        assert_eq!(suma_mod(10, 20, 0), None);
    }
      #[test]
    fn valores_maximos() {
        assert_eq!(suma_mod(255, 255, 255), Some(0));
    }
}
