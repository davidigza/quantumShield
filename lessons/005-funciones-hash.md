# Clase 005 — Funciones hash y SHA-256

## Teoría · 30 minutos

Objetivos. Distinguir hash y cifrado, explicar por qué existen colisiones y medir con XOR cómo cambia un resumen al modificar un bit.

### Bytes y resúmenes · 10 minutos

SHA-256 transforma una secuencia de bytes en un resumen de 256 bits. Los mismos bytes producen siempre el mismo resumen. Un cifrado reversible permite recuperar el mensaje con la clave adecuada. Un resumen pierde información y carece de una operación de descifrado.

Compara los bytes de abc y abb sin salto de línea. La última letra pasa de 01100011 a 01100010. Predice cuántos bits cambian en el resumen. El efecto avalancha describe la tendencia a cambiar aproximadamente la mitad de los bits de salida al alterar uno de entrada. Una sola medición ilustra el fenómeno sin demostrarlo.

### Colisiones · 10 minutos

Una función de 3 bits tiene 2³ salidas. Distribuye nueve mensajes distintos en esas ocho casillas. ¿Qué puedes garantizar? Generaliza a n bits. Dos mensajes distintos con el mismo resumen forman una colisión.

Dado un resumen, buscar un mensaje que lo produzca es buscar una preimagen. Dado un mensaje, buscar otro distinto con el mismo resumen es buscar una segunda preimagen. Para una colisión puedes elegir ambos mensajes.

### Ejercicio guiado del principio del palomar

Con 8 bits hay 256 salidas. Una colisión es posible desde el segundo mensaje distinto y queda garantizada al llegar a 257. Repetir el mismo mensaje solo demuestra determinismo.

Para estimar cuándo resulta probable, cuenta las parejas de cuatro mensajes A, B, C y D sin repetir el orden. ¿Cuántas parejas nuevas introduce E? Compara con buscar únicamente mensajes que coincidan con el resumen de A.

### Cumpleaños y búsqueda · 10 minutos

Con k mensajes hay k(k−1)/2 parejas. En el modelo de salidas uniformes independientes de n bits, cada pareja coincide con probabilidad 1/2ⁿ. El número esperado de parejas coincidentes es k(k−1)/(2·2ⁿ). Al crecer k en torno a 2^(n/2), una colisión empieza a ser probable. Compara con buscar una salida fijada de antemano. En un modelo ideal, Grover reduce el orden de consultas para buscar una preimagen de 2ⁿ a 2^(n/2). Es un problema distinto del cumpleaños.

Con 23 personas, incluyéndote, hay 253 parejas posibles y 22 que te incluyen. Con cumpleaños uniformes e independientes en 365 días, la probabilidad de alguna coincidencia es 1 − (364/365) × (363/365) × … × (343/365) ≈ 50,73 %. La de que alguien coincida contigo es 1 − (364/365)²² ≈ 5,86 %.

## Práctica educativa · 45 minutos

1. En 10 minutos compara new TextEncoder().encode("abc") en TypeScript con "abc".as_bytes() en Rust. Comprueba qué cambia al añadir un salto de línea.
2. En 15 minutos añade sha2 de RustCrypto solo al laboratorio con `cargo add sha2 -p quantumshield-lab-xor`. Crea hash.rs junto a primos.rs y declara el módulo. Implementa `pub fn resumen(datos: &[u8]) -> [u8; 32]` con Digest y Sha256. Distingue la vista prestada de entrada del array de tamaño fijo de salida.
3. En 10 minutos combina XOR y count_ones para medir la distancia entre los resúmenes de abc y abb. Repite con otro par que difiera en un bit.
4. En 10 minutos añade pruebas para abc, la entrada vacía y la repetición de una entrada. Ejecuta `cargo test --workspace --locked`. Usa un valor esperado independiente del código bajo prueba.

```rust
#[test]
fn vector_abc() {
    let hex: String = resumen(b"abc").iter().map(|b| format!("{b:02x}")).collect();
    assert_eq!(hex, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
}
```

### Laboratorio de distancia de Hamming

Implementa `pub fn bits_distintos(a: &[u8; 32], b: &[u8; 32]) -> u32`. Empareja bytes con zip, aplica XOR y suma los recuentos de bits activos. Antes de medir abc y abb, comprueba los extremos con dos arrays iguales y con dos arrays complementarios. Explica por qué el contador debe poder representar 256.

### Experimento de avalancha

Parte de los tres bytes de `abc`. Para cada índice i de 0 a 23, copia el original e invierte únicamente el bit i. Numera desde el bit menos significativo de cada byte. Usa i / 8 para seleccionar el byte e i % 8 para el desplazamiento. Compara cada resumen con el del original y calcula mínimo, máximo y media. Comprueba que i = 16 produce `abb` y una distancia de 124. Describe la muestra sin exigir una media exacta de 128.

Las 24 distancias coincidieron con hashlib. Mínimo 112 (i = 0), máximo 148 (i = 4), media 128,25 y desviación estándar poblacional 7,30 bits. La prueba imprime los datos. Añade una comprobación automática para la pareja conocida de la iteración 16.

### Dispersión de las mediciones

Después de calcular la media, convierte cada distancia a f64 antes de restar. Eleva cada diferencia al cuadrado con powi(2), suma y divide entre las 24 observaciones. Aplica sqrt() a la varianza para volver a expresar el resultado en bits. Contrasta el cálculo con 7,30 bits sin redondear los pasos intermedios.

Rust y Python coinciden en 53,3542 bits² de varianza poblacional y 7,3044 bits de desviación. Repetir las mismas 24 entradas reproduce los mismos resultados. Para ampliar el estudio hay que variar los mensajes base.

### Introducción a Grover

Para una búsqueda sin estructura con un único candidato válido entre N, Grover requiere del orden de √N consultas. Si N = 2ⁿ, el exponente pasa a n/2. Una consulta cuántica incluye una comprobación reversible del candidato. Distingue la búsqueda de una preimagen para un resumen fijado de la búsqueda de cualquier colisión.

## Examen · 15 minutos

1. ¿Por qué un resumen de longitud fija no permite reconstruir siempre la entrada?
2. Distingue preimagen, segunda preimagen y colisión con un ejemplo de cada una.
3. ¿Cuántas parejas forman 16 mensajes? ¿Cómo cambia la cuenta al duplicarlos?
4. ¿Qué diferencia hay entre &[u8] y [u8; 32]?
5. ¿Qué longitud y capacidad garantiza Vec::with_capacity(24) para u32? ¿Qué devuelve iter().min() inicialmente y por qué?
6. ¿Cuántos caracteres hexadecimales ocupa SHA-256? ¿Qué ocurre con la entropía al codificarlo?
7. ¿Qué mide (x ^ y).count_ones() para dos bytes? Calcula el resultado para 0x0f y 0x33.
8. ¿Por qué sería incorrecto exigir exactamente 128 bits modificados en cada prueba? Explica la desviación estándar y si repetir mil veces las mismas 24 mediciones aporta observaciones independientes. Propón una mejora.
9. Para un hash ideal de 160 bits, estima los órdenes de coste de preimagen clásica, colisión clásica y preimagen con Grover. ¿Qué mide el último?
10. Evalúa la afirmación de que Grover vuelve completamente inseguro SHA-256 y que codificar el resumen en hexadecimal soluciona el problema.

## Cierre del 13 de diciembre de 2026

Examen 9/10. Bloques A 2,75/3, B 3/3, C 1,75/2 y D 1,5/2. Pasan las 29 pruebas.

Con una solución uniforme entre N candidatos distintos recorridos sin repetición, la posición media es (N+1)/2. Con ensayos independientes de probabilidad 1/N, la espera media es N y el éxito tras N intentos no está garantizado. Para Grover, distinguir consultas de recursos físicos. Un coste del orden de 2^128 consultas corresponde al umbral de 128 bits en este modelo.
### Repaso de Grover con 64 cajas

Seis qubits de índice representan 64 candidatos. Para una solución, θ = arcsen(1/8) y la probabilidad tras k iteraciones es sen²((2k+1)θ). La primera cresta se alcanza con 6 iteraciones (99,66 %), frente al 71,80 % tras 8. La raíz cuadrada indica cómo crece el coste.
