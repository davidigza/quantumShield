# Clase 006 — AES y ChaCha20

Objetivos. Separar clave, bloque y flujo. Justificar la reversibilidad de XOR, detectar el riesgo de repetir un flujo y distinguir confidencialidad de autenticidad.

## Teoría · 30 minutos

### Repaso · 5 minutos

Ambas esperas son discretas. Sin repetición, la posición del premio es uniforme de 1 a 64. La media es (1+64)/2. Con reposición, cada intento tiene probabilidad p = 1/64. Tras un fallo vuelves al punto de partida, así que E = 1 + (1−p)E. Despejando, E = 1/p.

### Bloque y clave · 10 minutos

Para cada clave K, AES define una permutación de los 2¹²⁸ bloques posibles. Cada salida tiene exactamente una entrada y el descifrado aplica la permutación inversa. AES-128, AES-192 y AES-256 cambian el tamaño de clave y conservan el bloque de 16 bytes. En cambio, un resumen SHA-256 puede corresponder a múltiples mensajes.

Un modo determina cómo usar AES con mensajes de distintas longitudes. En CTR se cifran valores sucesivos de un contador para producir un flujo. Para 17 bytes se generan dos bloques y se usa un byte del segundo. Repetir un bloque de contador con la misma clave repite ese tramo del flujo.

### Flujo y autenticación · 15 minutos

ChaCha20 en la variante IETF usa clave de 32 bytes, nonce de 12 bytes y contador de 32 bits. Produce 64 bytes por bloque mediante sumas módulo 2³², rotaciones y XOR. El nonce identifica el mensaje y el contador distingue bloques dentro del mensaje. El nonce puede ser público y debe ser único para esa clave.

Si M es el mensaje y S el flujo, C = M ⊕ S. Como x ⊕ x = 0, se cumple C ⊕ S = M. Por ejemplo, 1010 ⊕ 1100 = 0110. Calcula qué queda en C₁ ⊕ C₂ si se reutiliza S.

Cambiar un bit de C cambia el mismo bit del mensaje recuperado con XOR. AES-GCM y ChaCha20-Poly1305 incorporan una etiqueta que permite detectar alteraciones. El receptor debe rechazar el mensaje si falla la verificación.

### Del hash al MAC

Si se envían C y SHA-256(C), cualquiera puede sustituir ambos por C′ y SHA-256(C′). Un MAC calcula una etiqueta con una clave secreta compartida. Por ejemplo, T = HMAC-SHA-256(K_auth, C). Quien recibe verifica la etiqueta con la misma clave. Cualquiera de los dos participantes puede generar etiquetas válidas.

Ejercicio. Se envía C = 11101101 con su etiqueta. Alguien aplica la máscara 00000100 a C y conserva la etiqueta original. ¿Qué bit cambiaría en el mensaje al aplicar XOR con el flujo? ¿Qué debería hacer el receptor si falla la verificación?

### Firmas y estado de AES · ejercicios 3 y 4

Bob puede generar un MAC válido porque conoce la clave compartida. Una firma permite separar la capacidad de firmar de la de verificar. Para atribuirla a Alice hace falta vincular la clave pública con ella.

Con el bloque decimal 10, 20, …, 160, cada columna consume cuatro bytes. El índice de entrada es 4 * c + f. El array de destino agrupa filas contiguas. Ambos ocupan 16 bytes aunque cambia el orden de los datos.

Práctica guiada en labs/classical/xor/src/aes.rs. Declara el módulo en lib.rs e implementa `pub fn a_estado(bloque: &[u8; 16]) -> [[u8; 4]; 4]`. Usa dos bucles con 0..4. Añade una prueba con el bloque anterior que compruebe tanto estado[1][2] == 100 como estado[2][1] == 70 para detectar una transposición.

### Ejercicios 6 y 7 · Coste e inversión del estado

El bucle interior sobre 0..i visita 0 + 1 + … + (n−1) = n(n−1)/2 pares. Es la misma cuenta que en el problema del cumpleaños. Tanto ese recorrido como el de n² celdas crecen en Θ(n²). En a_estado las dimensiones están fijadas por el tipo y siempre hay 16 asignaciones.

Implementa `pub fn a_bloque(estado: &[[u8; 4]; 4]) -> [u8; 16]` en aes.rs. Invierte la dirección de la copia y comprueba con 16 bytes distintos que `a_bloque(&a_estado(&bloque)) == bloque`. Conserva la prueba de orientación independiente. ¿Por qué podrían dos conversiones equivocadas superar la prueba de ida y vuelta?

### Pausa del 15 de diciembre de 2026

Retomar el ejercicio 7 con la función inversa y la prueba `conversion_ida_y_vuelta`. Quedan cuatro preguntas.

1. ¿Cuál es la complejidad temporal de a_bloque?
2. ¿Cuántas asignaciones de elementos realizan ambas conversiones juntas, sin contar las inicializaciones?
3. ¿Cómo crece el coste de aplicar a_estado a n bloques?
4. ¿Basta la prueba de ida y vuelta para validar la distribución de AES? Justifica tu respuesta.

## Práctica educativa · 45 minutos

1. En 10 minutos calcula a mano el cifrado y la recuperación de 01000001 con el flujo 10101100. Cambia el último bit del cifrado y repite la recuperación.
2. En 20 minutos crea flujo.rs en labs/classical/xor/src y declara el módulo. Implementa `pub fn aplicar(datos: &[u8], flujo: &[u8]) -> Option<Vec<u8>>`. Exige longitudes iguales antes de usar zip, que se detiene al agotar la entrada más corta. Compara con Uint8Array.map((byte, i) => byte ^ flujo[i]) en TypeScript. Allí también tienes que validar las longitudes. Usa un byte de flujo por posición en lugar de repetir el de xor_bytes.
3. En 15 minutos añade estas pruebas dentro del módulo, completa los casos de ida y vuelta y alteración de un bit y ejecuta `cargo test --workspace --locked`.

```rust
#[cfg(test)]
mod tests {
    use super::aplicar;

    #[test]
    fn flujo_por_posicion() {
        assert_eq!(aplicar(&[1, 1], &[2, 3]), Some(vec![3, 2]));
        assert_eq!(aplicar(&[], &[]), Some(vec![]));
    }

    #[test]
    fn longitudes_distintas() {
        assert_eq!(aplicar(&[1], &[]), None);
        assert_eq!(aplicar(&[], &[1]), None);
    }
}
```

Este ejercicio solo combina bytes. No genera un flujo seguro ni autentica datos. Mantenerlo fuera del núcleo funcional.

## Examen · 15 minutos

1. ¿Cuánto ocupan la clave y el bloque de AES-256?
2. ¿Cuántos bloques de flujo requieren 65 bytes con AES-CTR y con ChaCha20?
3. ¿Cómo se distinguen nonce y contador?
4. ¿Qué revela reutilizar el flujo si se conoce uno de los mensajes?
5. ¿Por qué una prueba de ida y vuelta puede pasar aunque se omita la autenticación?

Referencias: [FIPS 197](https://csrc.nist.gov/files/pubs/fips/197/final/docs/fips-197.pdf), [RFC 8439](https://www.rfc-editor.org/rfc/rfc8439.html) y [SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final).
