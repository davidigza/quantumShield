use sha2::{Digest, Sha256};

pub fn resumen(datos: &[u8]) -> [u8; 32] {
    let digest = Sha256::digest(datos);

    // 2. Convertir el resultado mediante .into()
    let hash: [u8; 32] = digest.into();

    // 3. Devolver el resultado
    hash
}

pub fn a_hexadecimal(datos: &[u8]) -> String {
    datos.iter().map(|byte| format!("{:02x}", byte)).collect()
}

pub fn bits_distintos(a: &[u8; 32], b: &[u8; 32]) -> u32 {
    a.iter()
        .zip(b.iter())
        .map(|(x, y)| (x ^ y).count_ones())
        .sum()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_abc() {
        let hash = resumen(b"abc");
        let resultado = a_hexadecimal(&hash);

        let esperado = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

        assert_eq!(resultado, esperado);
    }

    #[test]
    fn sha256_vacio() {
        let esperado = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
        let hash = resumen(b"");
        assert_eq!(a_hexadecimal(&hash), esperado);
    }

    #[test]
    fn sha256_determinista() {
        let primero = resumen(b"mensaje de prueba");
        let segundo = resumen(b"mensaje de prueba");
        assert_eq!(primero, segundo);
    }

    #[test]
    fn sha256_longitud() {
        let hash = resumen(b"cualquier entrada");
        assert_eq!(hash.len(), 32);
    }

    #[test]
    fn hexadecimal_ceros() {
        assert_eq!(a_hexadecimal(&[0, 1, 15]), "00010f");
    }

    #[test]
    fn hexadecimal_maximo() {
        assert_eq!(a_hexadecimal(&[255, 255]), "ffff");
    }

    #[test]
    fn experimento_avalancha() {
        let original = *b"abc";
        let mut distancias = Vec::with_capacity(24);
        let hash_original = resumen(&original);

        for i in 0..24 {
            let mut modificado = original;

            // 1. Calcular el índice del byte
            let indice_byte = i / 8;

            // 2. Calcular la posición del bit
            let indice_bit = i % 8;

            // 3. Invertir el bit mediante XOR
            modificado[indice_byte] ^= 1u8 << indice_bit;

            // 4. Calcular el nuevo hash
            let hash_modificado = resumen(&modificado);

            // 5. Calcular la distancia de Hamming
            let distancia = bits_distintos(&hash_original, &hash_modificado);

            if i == 16 {
                assert_eq!(
                    distancia, 124,
                    "La iteración 16 produjo {} bits distintos en lugar de 124",
                    distancia
                );
            }

            distancias.push(distancia);
        }

        assert_eq!(distancias.len(), 24);
        let minimo = distancias.iter().min().copied();
        let maximo = distancias.iter().max().copied();
        let suma: u32 = distancias.iter().sum();
        let media = suma as f64 / distancias.len() as f64;

        let suma_cuadrados: f64 = distancias
            .iter()
            .map(|&valor| {
                let diferencia = valor as f64 - media;
                diferencia.powi(2)
            })
            .sum();

        let varianza = suma_cuadrados / distancias.len() as f64;

        let desviacion_estandar = varianza.sqrt();

        println!("Varianza: {:.4}", varianza);
        println!("Desviación estándar: {:.4}", desviacion_estandar);

        println!("Minimo: {:?}", minimo);
        println!("Maximo: {:?}", maximo);
        println!("Media: {:.2}", media);
    }
}
