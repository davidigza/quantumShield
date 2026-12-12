# Clase 003 — Aritmética modular

## Teoría · 30 minutos

Hoy aprenderás a calcular residuos, reconocer números congruentes y programar una suma modular sin desbordamientos en Rust.

### Un contador de tres bits

En la clase 002 contamos ocho patrones posibles de tres bits. Numéralos del 0 al 7 y colócalos en círculo. Desde 6, avanzar cinco posiciones te lleva por 7, 0, 1, 2 y 3. Has recorrido una vuelta completa desde el origen más tres pasos. Escribimos 11 ≡ 3 (mod 8).

### División y congruencia

Para un entero a y un módulo positivo m existe una única pareja de enteros q y r que cumple

    a = q·m + r      con 0 ≤ r < m

El cociente q cuenta vueltas completas y el residuo r indica la posición. Para 11 = 1·8 + 3 obtenemos r = 3. Para −2 = (−1)·8 + 6 obtenemos r = 6. En Rust y TypeScript, la expresión (-2) % 8 da -2. Con enteros con signo en Rust, (-2_i32).rem_euclid(8) da 6.

Dos números son congruentes módulo m cuando su diferencia es múltiplo de m. Por ejemplo, 19 y 3 difieren en 16, dos vueltas de ocho. Al sumarles 5 a ambos, la diferencia sigue siendo 16. Por eso puedes reducir los operandos antes de sumar. Si a = qm + r y b = pm + s, entonces a + b = (q + p)m + r + s. Solo queda reducir r + s porque podría completar otra vuelta.

### Ejercicio guiado

Con módulo 8, parte de 7 y avanza 6 pasos. Escribe el recorrido, la división y el residuo. Después explica si 21 termina en la misma posición. Repite con módulo 5 y comprueba si se conserva la congruencia entre 13 y 21.

## Programación · 45 minutos

Trabaja en un módulo educativo separado dentro de labs/classical/xor/src/, sin modificar el núcleo.

1. Dedica 10 minutos a predecir los resultados de sumar 2 y 3 módulo 8, 7 y 1 módulo 8, 250 y 10 módulo 7 y cualquier pareja módulo 1. ¿Qué ocurre si el módulo vale cero?
2. En 15 minutos plantea la función `fn suma_mod(a: u8, b: u8, m: u8) -> Option<u8>`. Devuelve None para m igual a cero. Implementa primero los casos pequeños.
3. En 10 minutos revisa el caso 250 + 10. TypeScript representa 260 exactamente con number. Un u8 llega hasta 255. Piensa en qué momento debes convertir a u16 con u16::from y por qué el residuo final cabe en u8. Compara Option<u8> con number | undefined.
4. Dedica 10 minutos a las pruebas. Dentro del módulo empieza con este ejemplo y añade los casos anteriores, incluido el módulo cero.

```rust
#[test]
fn suma_sin_vuelta() {
    assert_eq!(suma_mod(2, 3, 8), Some(5));
}
```

Declara el módulo en lib.rs y ejecuta `cargo test --workspace --locked`. Comprueba que aparece cada prueba nueva. Si alguna falla, compara el resultado con tu cálculo manual.

## Evaluación · 15 minutos

1. ¿Por qué hay exactamente m residuos posibles para m positivo?
2. ¿Cómo comprobarías si 38 y 10 son congruentes módulo 7 usando una resta?
3. ¿Cuál es el residuo euclídeo de −3 módulo 5? Justifica tu respuesta con una división.
4. ¿Por qué reducir una suma después de un desbordamiento de u8 puede dar un resultado incorrecto módulo 7?

## Cierre del 12 de diciembre de 2026

Examen guiado de diez preguntas con 9,75/10. Matemáticas 4/4, Rust y desbordamientos 2,75/3 e ingeniería de software 3/3. Las 14 pruebas del workspace pasaron.

La suma máxima es 510 y cabe en `u16`. Tras excluir el cero, 1 ≤ m ≤ 255, así que 0 ≤ r ≤ m − 1 ≤ 254. La llamada `suma_mod(254, 0, 255)` alcanza ese máximo. Convertir el residuo a `u8` conserva su valor.

Para repasar la pregunta 6, compara `300u16 as u8`, que produce 44, con `u8::try_from(300u16).ok()`, que produce `None`.
