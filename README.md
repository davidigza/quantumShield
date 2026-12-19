# QuantumShield

Biblioteca experimental de cifrado para un destinatario. El núcleo Rust y el SDK web comparten la misma implementación. Los ejercicios del curso se mantienen en feature/lecciones y quedan fuera del workspace de main.

## Desarrollo

Se ha probado con Rust 1.100, wasm-pack 0.15, Node 24 y Chrome en macOS ARM64.

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-pack --locked
npm ci
cargo test --workspace --locked
npm run build
npm test
npm run dev
```

Abre la URL local en dos pestañas. Copia la clave pública de la primera a la segunda, cifra en la segunda y pega el resultado en la primera para descifrar. Recargar genera otra identidad. Usa solo datos de prueba.

La web estática se genera en apps/web/dist. Sírvela por HTTPS o localhost con el tipo application/wasm. Para crear un paquete instalable ejecuta `cd packages/sdk && npm pack` después de la compilación. Instala el archivo tgz en la aplicación consumidora con npm. El empaquetador debe conservar la URL del archivo wasm. Con Vite, excluye @quantumshield/sdk de optimizeDeps si se reubica la URL en desarrollo.

## Rust

Añade quantumshield-core como dependencia local desde crates/core.

```rust
use quantumshield_core::{Recipient, encrypt, Error};

fn ejemplo() -> Result<(), Error> {
    let receptor = Recipient::generate()?;
    let paquete = encrypt(&receptor.public_key(), b"hola")?;
    assert_eq!(receptor.decrypt(&paquete)?, b"hola");
    Ok(())
}
```

## Navegador

```ts
import { initialize } from '@quantumshield/sdk';

const { Recipient, encrypt } = await initialize();
const receptor = new Recipient();
try {
  const paquete = encrypt(receptor.publicKey(), new TextEncoder().encode('hola'));
  const datos = receptor.decrypt(paquete);
  console.log(new TextDecoder().decode(datos));
} finally {
  receptor.free();
}
```

Las operaciones tras initialize son síncronas y pueden bloquear la interfaz con mensajes grandes. La clave privada permanece en memoria y la API carece de exportación o recuperación. Un script malicioso en el mismo origen puede acceder a los datos. No hay garantía de borrado completo de memoria.

## Formato experimental QS01

Cada cifrado usa una encapsulación nueva de ML-KEM-768 de RustCrypto según [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final). La clave pública ocupa 1184 bytes. El secreto de 32 bytes se usa directamente como clave de un solo mensaje con [AES-256-GCM](https://csrc.nist.gov/pubs/sp/800/38/d/final). La aleatoriedad procede del sistema o de Web Crypto. La encapsulación de la dependencia puede provocar un panic si falla el generador del sistema.

El paquete concatena los campos en este orden.

| Campo | Bytes |
| --- | ---: |
| ASCII QS01 | 4 |
| Encapsulación ML-KEM | 1088 |
| Nonce aleatorio | 12 |
| Datos cifrados | 0 a 16 MiB |
| Etiqueta GCM | 16 |

Los primeros 1104 bytes se autentican como datos asociados. La interfaz representa el paquete y la clave pública en Base64. Verifica la clave pública por otro canal. Cualquiera que la conozca puede crear un mensaje válido. No se autentica al remitente ni se evitan repeticiones. La pérdida de la clave impide descifrar y su exposición compromete los mensajes guardados para ella.

QS01 es un formato propio experimental sin auditoría independiente ni certificación FIPS. Las pruebas funcionales no acreditan seguridad. Antes de usar datos reales se requiere revisión del protocolo, gestión de claves, validación independiente con vectores y auditoría de las implementaciones y dependencias.
