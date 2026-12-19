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

## Clase 005 - Funciones hash · completada el 13 de diciembre de 2026

- [x] Preparar la ficha y verificar las 22 pruebas previas.
- [x] Resolver el ejercicio del principio del palomar (5/5). Reconocer que 257 mensajes distintos garantizan una colisión en 8 bits.
- [ ] Repasar el efecto avalancha y distinguir colisiones, preimágenes y segundas preimágenes.
- [x] Deducir n(n−1)/2, calcular 190 parejas para 20 personas y elegir correctamente el umbral inferior a 30.
- [x] Aplicar la paradoja a 16 bits (5/5). El umbral del 50 % se cruza con 302 mensajes bajo el modelo ideal.
- [x] Añadir sha2 0.11.3 al laboratorio y verificar las 22 pruebas existentes.
- [x] Diseñar la firma de resumen (5/5), justificar el tamaño fijo de salida y preparar el módulo hash con las importaciones.
- [x] Distinguir objetivo fijo y pareja libre. Ejercicio de Grover 5/5, con tabla de costes y elección de SHA-512 para el objetivo hipotético.
- [x] Implementar resumen y responder las cuatro preguntas de diseño. Pasan las 22 pruebas previas y una comprobación temporal de abc coincide con el vector esperado.
- [x] Implementar a_hexadecimal y verificar temporalmente [1, 2], [18] y [0, 15, 255]. Preguntas 1 a 3 correctas.
- [x] Identificar los 4 bytes de deadbeef y explicar por qué la codificación hexadecimal conserva la entropía. Distinguir capacidad máxima y entropía efectiva.
- [x] Revisar las seis pruebas permanentes de SHA-256 y hexadecimal y los límites de los vectores conocidos. Pasan las 28 pruebas del workspace.
- [x] Implementar bits_distintos y medir 124 bits para abc y abb. Revisar XOR, coste lineal, distancia manual de 4 y diferencia entre media y resultado individual. Aclarar que u8 tiene 256 valores y máximo 255.
- [x] Resolver la tabla de índices y máscaras (9/9), incluidos los cambios de byte en 8 y 16.
- [x] Justificar la división entera, el módulo, la cancelación de XOR y el uso de una copia independiente en cada medición (4/4).
- [x] Ejecutar experimento_avalancha y contrastar las 24 distancias con Python. Media 128,25 bits. Repasar por qué i = 16 reproduce los 124 bits de abc frente a abb.
- [x] Verificar las aserciones del bit 16 y las 24 mediciones. Corregir la acumulación en un único vector. Mínimo 112, máximo 148 y media 128,25. Pasan las 29 pruebas.
- [x] Explicar None, NaN, longitud, capacidad y media final. Verificar las capacidades iniciales 0 y 24 en el entorno local.
- [x] Calcular en Rust la varianza poblacional (53,3542 bits²) y la desviación (7,3044 bits). Verificar ambas con Python y revisar los límites del modelo ideal.
- [x] Examen 005, bloque A (2,75/3). Revisar el dominio finito de SHA-256 y el ejemplo de contraseñas predecibles. Parejas correctas (120 y 496).
- [x] Examen 005, pregunta 4 (1/1). Justificar la entrada prestada y la salida de longitud fija.
- [x] Preguntas 5 y 6 completadas. Bloque B 3/3 y acumulado 5,75/6. Verificados 256 resúmenes distintos para las 256 entradas de un byte.
- [x] Bloque C (1,75/2). Hamming 4 de tipo u32. Revisar la diferencia entre SAC e independencia y la clasificación de SipHash. Acumulado 7,5/8.
- [x] Bloque D (1,5/2). Examen aprobado con 9/10. Las 29 pruebas del workspace pasan.
- [x] Repaso de Grover con 64 cajas (7/7). Distinguir la escala √64 = 8 de las 6 iteraciones del primer máximo.
- [x] Repaso antes de la clase 006 (4/4). Ambas distribuciones son discretas. Posición uniforme frente a espera geométrica.

## Clase 006 - AES y ChaCha20 · iniciada el 15 de diciembre de 2026

- [x] Preparar lessons/006-aes-chacha20.md y verificar las 29 pruebas previas.
- [x] Revisar bloque, clave y reversibilidad (4/4). Identificar que alterar el cifrado cambia el mensaje recuperado.
- [x] Ejercicio 2 (4/4). Distinguir errores accidentales de sustituciones deliberadas y proponer una clave compartida para autenticar.
- [x] Ejercicio 3 (4/4). Explicar por qué Bob también puede generar el MAC y proponer claves asimétricas para firmar.
- [x] Ejercicio 4 (4/4). Construir el estado AES, calcular tamaños y justificar el índice 4 * c + f. Acumulado 16/16.
- [x] Revisar a_estado, declarar el módulo y verificar las 16 posiciones. Pasan las 30 pruebas del workspace.
- [x] Ejercicio 6 (5/5). Justificar 15, 64 y 6 ejecuciones, explicar el retorno de () y deducir n² visitas.
- [x] Pausa del 15 de diciembre de 2026 tras la introducción a Big O. Clase 006 en curso.
- [ ] Retomar el ejercicio 7 en labs/classical/xor/src/aes.rs. Implementar a_bloque, escribir conversion_ida_y_vuelta y revisar las cuatro preguntas antes de avanzar.
- [ ] Predecir qué bit cambia al descifrar y razonar sobre la verificación de un MAC.
- [ ] Estudiar nonce, contador, reutilización de flujo y autenticación.
- [ ] Implementar aplicar en el laboratorio y ejecutar las nuevas pruebas.
- [ ] Completar el examen y confirmar comprensión.
