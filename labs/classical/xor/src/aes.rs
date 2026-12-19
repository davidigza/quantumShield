pub fn a_estado(bloque: &[u8; 16]) -> [[u8; 4]; 4] {
    let mut estado = [[0u8; 4]; 4];

    for columna in 0..4 {
        for fila in 0..4 {
            estado[fila][columna] = bloque[fila + 4 * columna];
        }
    }

    estado
}

#[cfg(test)]
mod tests {
    use super::a_estado;

    #[test]
    fn organiza_el_bloque_por_columnas() {
        let bloque = [
            10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160,
        ];
        assert_eq!(
            a_estado(&bloque),
            [
                [10, 50, 90, 130],
                [20, 60, 100, 140],
                [30, 70, 110, 150],
                [40, 80, 120, 160],
            ]
        );
    }
}
