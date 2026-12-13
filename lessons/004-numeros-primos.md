# Clase 004 — Números primos

## Teoría · 30 minutos

Objetivos del día. Aprenderás a reconocer primos, justificar cuándo dejar de buscar divisores y escribir una función en Rust que funcione para todo u8.

### Repaso · 5 minutos

Predice el resultado y el tipo de `260u16 as u8` y `u8::try_from(260u16).ok()`. Explica qué ocurre con un valor que supera 255.

### De los residuos a los divisores · 10 minutos

Para d positivo, escribir n = q·d + r permite preguntar si podemos repartir n objetos en grupos de d sin que sobre ninguno. Si r = 0, decimos que d divide a n. En Rust y TypeScript podemos comprobarlo con `n % d == 0` y `n % d === 0`, respectivamente.

Un primo es un entero mayor que 1 con exactamente dos divisores positivos distintos, 1 y él mismo. El 1 solo tiene uno. El 0 es divisible por todo entero positivo. Ninguno de los dos es primo ni compuesto.

Con 12 fichas puedes formar rectángulos de 1 × 12, 2 × 6 y 3 × 4. Las dos últimas parejas demuestran que 12 es compuesto. Con 13 fichas solo puedes formar una fila de 13 o girarla.

### ¿Cuándo podemos parar? · 15 minutos

Si n es compuesto, existe una pareja n = a·b con 2 ≤ a ≤ b. Multiplicar a ≤ b por a da a² ≤ a·b = n. Por tanto, si hay una pareja, encontraremos su factor menor probando desde 2 mientras d² ≤ n.

Para 13 probamos 2 y 3. Los residuos son 1 y 1. Como 4² > 13, ya podemos parar. Para 25 necesitamos incluir el caso 5² = 25. Si paramos justo antes, lo clasificaremos mal.

Dibuja una tabla con d, d² y el residuo para 29 y 49. Marca dónde te detienes y por qué.

## Práctica · 45 minutos

Trabaja en el laboratorio educativo labs/classical/xor/src/. Este ejercicio de divisibilidad con bytes no sirve para generar claves reales.

1. En 10 minutos crea primos.rs y declara el módulo en lib.rs. Escribe la firma `pub fn es_primo(n: u8) -> bool`. Compara con `function esPrimo(n: number): boolean`. ¿Qué entradas permite number que u8 excluye?
2. En 15 minutos trata los valores menores que 2. Prueba divisores desde 2 con un bucle while. Decide cuándo puedes devolver false y cuándo tienes evidencia suficiente para devolver true.
3. En 10 minutos sigue el bucle para 251. ¿Qué pasa cuando d llega a 16? Revisa el tipo de ambos operandos antes de multiplicar. TypeScript representa 256 exactamente como number.
4. En 10 minutos coloca esta prueba dentro de primos.rs y añade casos para 0, 1, 2, un compuesto par, 29, 251 y 255. Predice cada resultado antes de ejecutar `cargo test --workspace --locked`.

```rust
#[test]
fn detecta_cuadrado_de_primo() {
    assert!(!es_primo(49));
}
```

## Preguntas de repaso

1. ¿Por qué 1 queda fuera de la definición de primo?
2. ¿Qué divisores probarías para 37 y por qué bastan?
3. ¿Qué error introduce usar d² < n en lugar de d² ≤ n? Da un ejemplo propio.
4. ¿Por qué convertir el producto a u16 después de multiplicar puede llegar demasiado tarde?

## Examen guiado · 15 minutos

### A. Matemáticas

1. Define un número primo.
2. Clasifica 91 y justifica tu respuesta.
3. Explica por qué basta buscar divisores hasta la raíz cuadrada.
4. Justifica la igualdad en d² ≤ n con un ejemplo distinto de 49.

### B. Rust

5. ¿Qué cambia al añadir mut a la declaración de divisor?
6. Para d de tipo u8, compara u16::from(d * d) con u16::from(d) * u16::from(d). ¿Cuál evita el desbordamiento y por qué?
7. Si la entrada fuese u32, ¿qué tipo elegirías para calcular el cuadrado del divisor? Justifica tu elección.

### C. Algoritmos y pruebas

8. Compara O(n) y O(√n) usando un millón como ejemplo.
9. ¿Qué ocurre si eliminas el incremento del divisor? ¿Afecta a todas las entradas?
10. ¿Bastan ocho pruebas para garantizar la corrección en todo u8? ¿Cómo comprobarías exhaustivamente el comportamiento?

## Evaluación del 13 de diciembre de 2026

Matemáticas 3,5/4, Rust 2,25/3 y algoritmos 3/3. Total 8,75/10.
Las 22 pruebas del workspace pasaron. Una prueba temporal adicional comparó los 256 valores con una referencia que exige n ≥ 2 y descarta divisores en el intervalo 2..n. No hubo discrepancias.

Clase cerrada. En el repaso final se identificó correctamente la hipótesis B. Si ambos factores fueran mayores que √n, su producto sería mayor que n, lo que contradice a·b = n.
