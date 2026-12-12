# Clase 002 — Entropía, generación de claves y fuerza bruta

## Teoría · 30 minutos

Al terminar podrás contar las claves posibles, distinguir longitud de impredecibilidad, explicar de dónde sale la aleatoriedad criptográfica y calcular el coste de una búsqueda exhaustiva bajo un modelo explícito.

### Espacio de claves

Cada bit admite dos valores. Si todas las combinaciones de `n` bits son posibles, hay `2^n` candidatos. Para dos bits son `00`, `01`, `10` y `11`. Cada bit adicional duplica el número de candidatos. En el XOR de la clase 001, repetir una máscara de un byte sobre un mensaje largo sigue usando una sola clave de ocho bits.

### Entropía y generación

La entropía de Shannon mide la incertidumbre media de una distribución. Si un resultado tiene probabilidad `p`, su sorpresa es `−log₂(p)` bits. Para calcular la media, multiplica la sorpresa de cada resultado por su probabilidad y suma. Si hay `N` resultados equiprobables, todos aportan la misma sorpresa y la entropía es `log₂(N)`. Cuatro resultados equiprobables dan 2 bits.

La min-entropía es `−log₂(p_max)`, donde `p_max` es la probabilidad del resultado más probable. Describe la probabilidad de acertar con la mejor apuesta en un solo intento. Una moneda justa da 1 bit de Shannon y 1 bit de min-entropía. Si sale cara el 75 % de las veces, la entropía de Shannon baja a unos 0,811 bits y la min-entropía a unos 0,415 bits. Si todos los bits de una clave copian el resultado de una sola moneda justa, la clave tendrá 1 bit de entropía aunque ocupe muchos bytes.

Una fuente de entropía aporta incertidumbre inicial. Un generador criptográfico determinista puede expandir una semilla adecuada en una secuencia computacionalmente impredecible para quien desconoce su estado. Con el mismo estado inicial y las mismas entradas produce la misma secuencia. Para claves reales se usa la fuente criptográfica que ofrece la plataforma o una biblioteca reconocida, siguiendo la generación de claves del algoritmo elegido. [NIST SP 800-90C](https://csrc.nist.gov/pubs/sp/800/90/c/final)

### Coste de una búsqueda exhaustiva

Supón una clave uniforme entre `N` candidatos, un orden fijo sin repeticiones y un criterio que distingue la clave correcta de todas las demás. La posición correcta es uniforme entre 1 y `N`. Su promedio es `(N + 1) / 2` y el peor caso requiere `N` intentos. Para cuatro candidatos, el promedio es `(1 + 2 + 3 + 4) / 4 = 2,5`. Si conoces una tasa fija de intentos por segundo, divide los intentos por esa tasa para obtener segundos.

## Programación · 45 minutos

1. Calcula el peor caso y el promedio para una clave uniforme de un byte. Repite el cálculo para dos bytes independientes y uniformes. Usa una tasa hipotética de 1000 intentos por segundo y convierte ambos peores casos a segundos.
2. Escribe una función de Rust `fn espacio_claves(bits: u32) -> Option<u64>` para un laboratorio educativo. Empieza por el caso de 0 bits. Después calcula la potencia de dos y usa una operación comprobada para devolver `None` si el resultado queda fuera de `u64`. Trata la firma como una pista e intenta el cuerpo primero.
3. En TypeScript, `number` representa números en coma flotante. Las potencias de dos dentro de su rango finito son representables, pero a partir de `2^53` ya no puedes distinguir todos los enteros consecutivos. `bigint` permite manipular conteos enteros exactos grandes. En Rust, `u64` representa enteros exactos hasta `2^64 − 1` y `Option<u64>` expresa que un resultado puede quedar fuera de rango.
4. Añade pruebas con `#[test]` y `assert_eq!` para 0, 8, 63 y 64 bits. Calcula primero qué debería devolver cada caso. Luego ejecuta `cargo test --workspace --locked` una vez incorporado el ejercicio a un crate educativo del workspace.

## Evaluación · 15 minutos

1. ¿Cuándo un byte tiene 8 bits de entropía? Da un ejemplo de un byte con solo 1 bit de entropía.
2. ¿Qué mide la min-entropía de una distribución y cómo afecta un sesgo a la mejor apuesta?
3. ¿Por qué la media de una búsqueda uniforme sin repeticiones es `(N + 1) / 2`?
4. ¿Qué aporta una fuente de entropía y qué aporta un generador criptográfico?

La clase se cierra al revisar el cálculo, la implementación, las pruebas y las respuestas. Registra el resultado en `PROGRESS.md`.
