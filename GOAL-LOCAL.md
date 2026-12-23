> Objetivo local anterior, ya cerrado. La prioridad vigente se define en [ADR 5](docs/decisions/0005-product.md).

Completa en main la fase local de QuantumShield. Entrega una demostración bancaria privada, reproducible sin servicios externos, que permita evaluar la protección de registros con claves gestionadas por la organización. Usa únicamente datos sintéticos, identidades simuladas y claves efímeras. El objetivo termina con evidencia local y un informe de límites, sin esperar a proveedores, auditores ni dispositivos físicos.

Sigue AGENTS.md y ADR 3. Comunica el progreso en español y escribe código y documentación técnica en inglés. Conserva los cambios existentes y todas las comprobaciones de ML-KEM-768 RC3. Mantén separados el SDK, enterprise/records, QS01, FacePilot y mensajería.

## Forma de trabajo

Revisa el estado real, los documentos del proyecto y la salida de python3 scripts/work_queue.py. Reutiliza lo ya probado. Registra en BACKLOG.md las tareas locales que falten con ID, dependencias y aceptación observable. Atiende primero fallos de seguridad y corrección. Marca ACTIVE antes de editar y DONE solo con evidencia. Delega trabajo independiente según AGENTS.md cuando aporte valor. Actualiza STATUS.md y, cuando corresponda, CHANGELOG.md y las decisiones técnicas.

Continúa sin pedir confirmaciones rutinarias. Si una tarea requiere una decisión reservada, una dependencia de riesgo, recursos externos o herramientas no disponibles, registra BLOCKED, la evidencia y la condición exacta para reanudarla. Sigue con las demás. Respeta las pausas, permisos y presupuesto. No inventes tareas para prolongar el objetivo.

## 1. Cerrar BANK-39 y fijar la referencia local

Verifica la versión de SQLite y las versiones observadas de Chromium, Firefox y WebKit frente a los metadatos fijados de Playwright para cada navegador. Prueba que se rechazan motores ausentes y versiones discordantes. Ejecuta las pruebas específicas y la revisión desde una copia limpia con security/records_review.py y su opción --check. Registra comandos, versiones y resultados. Distingue el commit de partida de los cambios locales sin confirmar.

## 2. Validar el flujo bancario completo

Reutiliza el núcleo Rust, SQLite, el cliente TypeScript y los proveedores simulados. Cubre creación, lectura, actualización, rotación, revocación, aislamiento entre organizaciones, cambios concurrentes, integridad, caída del proveedor y recuperación tras reinicio o pérdida de respuesta. Comprueba que una denegación impide entregar datos, que una operación incierta puede consultarse sin repetirla y que las pruebas detectan registros obsoletos cuando existe una revisión fiable. Verifica los eventos de auditoría sin registrar datos sensibles. Documenta qué depende del servidor, de la custodia de claves y del almacenamiento de revisiones. No cierres BANK-08 ni BANK-11 con simulaciones.

## 3. Evaluar las ampliaciones locales

Revisa primero research/bank-formats.md y research/bank-pq.md. Evalúa por separado el cifrado autenticado de archivos por streaming, el transporte de claves con ML-KEM-768 y las firmas ML-DSA. Usa formatos revisados y bibliotecas mantenidas disponibles dentro de los permisos del proyecto. No diseñes protocolos propios ni modifiques el formato de registros o las garantías públicas.

Cuando haya un perfil adecuado y dependencias admisibles, implementa prototipos privados aislados. Para archivos, comprueba memoria acotada, truncamiento, reordenación y ausencia de archivos finales incompletos. Para transporte y firmas, verifica vectores disponibles, interoperabilidad y rechazo de datos alterados en la capa correspondiente, respetando el rechazo implícito de ML-KEM. Si falta un requisito, entrega la comparación técnica, la decisión pendiente y las pruebas necesarias. Identifica claramente qué se ejecutó y qué queda como propuesta.

## 4. Entregar una demostración bancaria local

Crea un panel privado conectado al flujo real de pruebas Rust y TypeScript. Permite crear y leer un registro ficticio, inspeccionar su representación cifrada, cambiar de identidad simulada, revocar acceso, manipular una copia, rotar claves, simular una caída y recuperar una operación con respuesta perdida. Muestra los resultados observados y distingue los componentes simulados. No expongas claves maestras ni credenciales al navegador. Incluye reinicio del escenario aislado, instrucciones de arranque con un comando y pruebas automatizadas en los tres motores de escritorio. Comprueba que funciona sin servicios externos una vez disponibles las dependencias locales.

## 5. Medir y verificar

Ejecuta primero las comprobaciones aplicables de formato, Clippy, compilaciones bloqueadas, pruebas positivas y negativas, interoperabilidad, TypeScript, Node y navegadores. Comprueba el núcleo aislado y los workspaces afectados, incluidos los controles portables si cambian entradas compartidas. Verifica inventario, licencias, dependencias y contenido de paquetes con la evidencia disponible. Señala cualquier comprobación que requiera información externa actualizada.

Después mide latencia, rendimiento y memoria para tamaños representativos de registros y, si existe el prototipo, archivos. Registra entorno, tamaños, repeticiones, dispersión y comandos. Separa el coste del núcleo del almacenamiento y del proveedor simulado. No extrapoles los resultados a un banco real.

## 6. Cierre y entrega

Revisa el diff, repite los controles afectados desde una copia limpia y deja una guía de integración, un guion de demostración, un resumen de mediciones y un índice de evidencias reproducibles en STATUS.md. Informa en español de lo que funciona, cómo probarlo, qué falló y qué queda pendiente. Distingue pruebas internas, interoperabilidad y auditoría independiente.

Finaliza cuando no quede trabajo local ejecutable de estas fases y cada criterio tenga una prueba superada o un bloqueo documentado. Si falta un entregable, declara el cierre parcial. Mantén abiertos el proveedor y entorno autorizados, la auditoría externa y su repetición, las pruebas físicas aplazadas y las decisiones de publicación. No declares producción, certificación, cumplimiento regulatorio ni protección poscuántica integral.

No accedas a bancos, cuentas cloud, tokens ni datos reales. No contrates servicios, instales herramientas globales, cambies permisos, elimines trabajo, selecciones licencias, hagas commits o pushes ni publiques. No actives tareas programadas.
