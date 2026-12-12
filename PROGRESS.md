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
- [ ] Repaso recomendado para la próxima sesión. Distinguir `as u8` de `u8::try_from(...).ok()` con un valor fuera de rango.
