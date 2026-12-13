# Progreso de QuantumShield

Fecha de inicio: 2026-12-04.

## Entorno

- [x] macOS ARM64.
- [x] Git.
- [x] Node.js.
- [x] Python.
- [x] Rust 1.100.1.
- [x] Cargo 1.100.1.
- [x] wasm-pack 0.15.1.
- [x] Target aarch64-apple-darwin.
- [x] Target wasm32-unknown-unknown.
- [x] Verificar extensiones de VS Code.
- [x] Configurar Codex.

## Clase 001 - XOR

- [x] Fundamentos teóricos.
- [x] Laboratorio interactivo.
- [x] Examen: 4 de 4 respuestas correctas.
- [x] Verificar estructura del repositorio y los dos miembros del workspace.
- [x] Ejecutar las pruebas iniciales con `cargo test --workspace --locked` (2 aprobadas, ambas de la plantilla de suma).
- [x] Guardar la ficha y los ejercicios de la clase en `lessons/001-xor.md`.
- [x] Implementar XOR de un byte en el laboratorio Rust.
- [x] Añadir y ejecutar las pruebas de XOR.
- [x] Revisar el ejercicio y confirmar la comprensión antes de cerrar la clase.

## Clase 002 - Entropía, generación de claves y fuerza bruta

- [x] Guardar la ficha y los ejercicios de la clase en `lessons/002-entropia.md`.
- [x] Confirmar las 4 pruebas existentes del workspace antes de la práctica.
- [x] Revisar el cálculo del espacio de claves y el coste de búsqueda para uno y dos bytes uniformes.
- [x] Implementar `espacio_claves` y comprobar el caso de cero bits (5 pruebas del workspace aprobadas).
- [x] Añadir y ejecutar las pruebas de 8, 63 y 64 bits (8 pruebas del workspace aprobadas).
- [x] Completar la evaluación guiada de cuatro preguntas sobre entropía, búsqueda exhaustiva y generación determinista.

## Clase 003 - Aritmética modular · completada el 12 de diciembre de 2026

- [x] Preparar la ficha en `lessons/003-aritmetica-modular.md`.
- [x] Verificar las 8 pruebas previas del workspace.
- [x] Revisar residuos y congruencias (5 de 5 congruencias correctas).
- [x] Distinguir los cuatro métodos de suma y justificar la resta circular en u8.
- [x] Revisar el caso de módulo cero y la conversión a u16 antes de sumar.
- [x] Implementar suma_mod y resolver las cinco preguntas sobre conversiones y Option.
- [x] Completar las seis pruebas de suma modular, incluido el módulo cero. Las 14 pruebas del workspace pasan.
- [x] Completar el examen guiado con 9,75/10 y justificar por qué el residuo cabe en u8.
- [x] Distinguir `as u8` de `u8::try_from(...).ok()` con un valor fuera de rango.

## Clase 004 - Números primos · completada el 13 de diciembre de 2026

- [x] Guardar la ficha en `lessons/004-numeros-primos.md` y verificar las 14 pruebas previas.
- [x] Repasar las conversiones con 260 y aclarar la sintaxis de `Option<u8>`.
- [x] Identificar los divisores y clasificar los ocho números correctamente. Justificar por qué 1 no es primo.
- [x] Revisar las tablas de 29 y 49, corregir 29 % 4 y reconocer cuándo terminar al encontrar un divisor.
- [x] Declarar el módulo primos e implementar el caso n < 2 e inicializar el divisor en 2.
- [x] Implementar el bucle con retorno anticipado e incremento del divisor. Pasan las 14 pruebas previas, que aún no cubren es_primo.
- [x] Completar es_primo con multiplicación y comparación en u16. Compila y pasan las 14 pruebas previas.
- [x] Revisar las ocho pruebas de es_primo y su propósito. Pasan las 22 pruebas del workspace, incluidos 49, 251 y 255.
- [x] Revisar el bloque A del examen. Identificar 91 = 7 × 13 y explicar la igualdad para cuadrados de primos.
- [x] Bloque A (3,5/4). Reconocer la contradicción n > n y proponer 121 = 11².
- [x] Bloque B (2,25/3). Revisar E0384 al reasignar una variable inmutable y la cota del producto de dos u32.
- [x] Pregunta 8 (1/1). Comparar el coste lineal y el de raíz cuadrada en el peor caso cerca de un millón. Acumulado de 6,75/8.
- [x] Preguntas 9 y 10 (2/2). Identificar los bucles infinitos y diseñar una prueba diferencial. Verificación temporal de 256 valores sin discrepancias.
- [x] Examen completado el 13 de diciembre de 2026 con 8,75/10 (bloque C 3/3).
- [x] Confirmar la hipótesis de la pregunta 3 al elegir B. Ambos factores serían mayores que √n.
