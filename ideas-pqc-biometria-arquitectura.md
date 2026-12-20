# Librería de cifrado post-cuántico + biometría: notas y arquitectura

Fecha: 2026-12-20

## 1. Resumen de la idea inicial y por qué ajustar el enfoque

- **No derivar claves desde biometría:** La biometría es ruidosa, tiene entropía limitada y no es revocable. Úsala solo como puerta de autenticación local.
- **No usar ML-KEM como cifrado directo ni "descifrar con clave pública":** ML-KEM es un KEM (encapsulación de clave). Para cifrar hacia un receptor se usa su clave pública (o híbrido con ECDH/X25519) y para autenticar origen se firma con tu clave privada (p. ej., ML-DSA).
- **Acceso legal / gobernanza:** Ningún candado matemático distingue entre atacante y orden judicial. El control de acceso o custodia debe vivir en la capa de aplicación/gobernanza (p. ej., HSM auditado o umbral), nunca debilitando la primitiva.

## 2. Arquitectura recomendada

- **Intercambio de claves:** ML-KEM (preferiblemente híbrido con X25519 / ECDH).
- **Cifrado de datos:** AES-256-GCM o ChaCha20-Poly1305 (AEAD).
- **Firma / autenticación:** ML-DSA.
- **Biometría:** Desbloqueo local mediante Secure Enclave, Android Keystore (StrongBox), TPM o WebAuthn.
- **Separación de planos:**
  - Plano biométrico: plantilla no exportable en hardware.
  - Plano criptográfico: claves aleatorias o encapsuladas, con limpieza de memoria (zeroization).

## 3. Interfaz agnóstica en Rust

```rust
use zeroize::Zeroizing;

#[derive(Debug, Clone)]
pub struct AuthPolicy {
    pub validity_seconds: u32,
    pub invalidate_on_enrollment_change: bool,
    pub user_confirmation_required: bool,
}

#[derive(Debug, Clone)]
pub struct AuthContext {
    pub reason: String,
    pub correlation_id: [u8; 16],
}

#[derive(Debug)]
pub enum KeyProviderError {
    AuthCancelled,
    AuthFailed,
    EnrollmentInvalidated,
    HardwareUnavailable,
    UnsupportedAlgorithm,
    CryptoError(String),
}

pub type KeyId = String;
pub type WrappedKey = Vec<u8>;
pub type Ciphertext = Vec<u8>;
pub type SharedSecret = Zeroizing<Vec<u8>>;
pub type SignatureBytes = Vec<u8>;

#[async_trait::async_trait]
pub trait BiometricVaultProvider: Send + Sync {
    async fn provision_kek(&self, key_id: &KeyId, policy: AuthPolicy) -> Result<(), KeyProviderError>;
    async fn wrap_dek(&self, kek_id: &KeyId, dek: Zeroizing<[u8; 32]>, ctx: AuthContext) -> Result<WrappedKey, KeyProviderError>;
    async fn unwrap_dek(&self, kek_id: &KeyId, wrapped_dek: &[u8], ctx: AuthContext) -> Result<Zeroizing<[u8; 32]>, KeyProviderError>;
    async fn revoke_key(&self, key_id: &KeyId) -> Result<(), KeyProviderError>;
}

#[async_trait::async_trait]
pub trait PqcKeyProvider: Send + Sync {
    async fn encapsulate_ml_kem(&self, recipient_pub_key: &[u8]) -> Result<(Ciphertext, SharedSecret), KeyProviderError>;
    async fn decapsulate_ml_kem(&self, key_id: &KeyId, ciphertext: &[u8], ctx: AuthContext) -> Result<SharedSecret, KeyProviderError>;
    async fn sign_ml_dsa(&self, key_id: &KeyId, domain_tag: &str, message_digest: &[u8], ctx: AuthContext) -> Result<SignatureBytes, KeyProviderError>;
}


export interface AuthPolicy {
  validitySeconds: number;
  invalidateOnEnrollmentChange: boolean;
  userConfirmationRequired: boolean;
}

export interface AuthContext {
  reason: string;
  correlationId: Uint8Array;
}

export type KeyProviderErrorCode =
  | "AUTH_CANCELLED"
  | "AUTH_FAILED"
  | "ENROLLMENT_INVALIDATED"
  | "HARDWARE_UNAVAILABLE"
  | "UNSUPPORTED_ALGORITHM"
  | "CRYPTO_ERROR";

export class KeyProviderError extends Error {
  constructor(public readonly code: KeyProviderErrorCode, message?: string) {
    super(message ?? code);
    this.name = "KeyProviderError";
  }
}

export interface BiometricVaultProvider {
  provisionKek(keyId: string, policy: AuthPolicy): Promise<void>;
  wrapDek(keyId: string, dek: Uint8Array, ctx: AuthContext): Promise<Uint8Array>;
  unwrapDek(keyId: string, wrappedDek: Uint8Array, ctx: AuthContext): Promise<Uint8Array>;
  revokeKey(keyId: string): Promise<void>;
}

export interface PqcKeyProvider {
  encapsulateMlKem(recipientPubKey: Uint8Array): Promise<{ ciphertext: Uint8Array; sharedSecret: Uint8Array }>;
  decapsulateMlKem(keyId: string, ciphertext: Uint8Array, ctx: AuthContext): Promise<Uint8Array>;
  signMlDsa(keyId: string, domainTag: string, messageDigest: Uint8Array, ctx: AuthContext): Promise<Uint8Array>;
}


5. Checklist de ingeniería
[ ] Separación de dominios en HKDF/SHAKE y etiquetas de firma (domainTag).
[ ] Zeroization de secretos en memoria y sin registros en logs.
[ ] Cabecera autenticada con versión de suite y criptoagilidad.
[ ] Flujo de recuperación alternativo (frase cifrada o custodia) ante fallo biométrico.
[ ] Adaptadores de plataforma separados del núcleo.


1. Primitivas y composición criptográfica
Modos híbridos por defecto: Combinar intercambio clásico (p. ej., X25519) con ML-KEM en una derivación conjunta (HKDF/SHAKE) para cubrir tanto amenazas cuánticas como posibles fallos de juventud en retículos.
Firmas con doble postura: Soportar ML-DSA y, para escenarios de larga vida o auditoría estricta, evaluar firmas basadas en hash con estado o sin estado (según política de despliegue).
AEAD de 256 bits + rotación agresiva: AES-256-GCM o ChaCha20-Poly1305 con límites estrictos de bytes/mensajes por clave para reducir el margen de Grover y el desgaste de nonces.
Ratcheting post-cuántico: Adaptar double ratchets a renovaciones periódicas con KEM para lograr forward secrecy y post-compromise security tras un compromiso de sesión.
2. Criptoagilidad y supervivencia a largo plazo
Cabeceras autenticadas con suite versionada: Incluir en el AAD el identificador de algoritmo, parámetros y versión; si un esquema cae en el futuro, el cliente rechaza o migra sin ambigüedad.
Negociación downgrade-proof: Prohibir bajadas silenciosas a suites clásicas o sin autenticación; exigir políticas explícitas de mínimos en el llamador.
Doble encapsulación / cascade configurable: Permitir que organizaciones de alto riesgo exijan dos familias distintas en el intercambio antes de derivar la clave maestra.
Formatos de clave auto-descriptivos: Metadatos de caducidad y algoritmo en certificados/identidades para planificar rotaciones masivas antes de un hito criptanalítico.
3. Defensa frente a implementaciones y canales laterales
Cero matemáticas de retículos propias: Apoyarse en implementaciones revisadas y bindings auditados (por ejemplo, evitar reescribir aritmética modular o muestreo discreto desde cero).
Tiempo constante y masking: Proteger desencapsulación y firma frente a timing, cache y potencia, especialmente en dispositivos embebidos.
Aislamiento de memoria y zeroization: Limpiar semillas, polinomios intermedios y secretos de sesión; usar guard pages o mlock cuando el SO lo permita.
Pruebas diferenciales y fuzzing de vectores: Comparar salida contra vectores oficiales (NIST/KAT) y mutar cabeceras, ciphertexts y nonces para detectar pánicos o fugas.
4. Ergonomía de API y gobernanza operativa
API segura por defecto (pit of success): Ocultar parámetros crudos; exponer perfiles como MessagingHybrid, StorageAtRest o ArtifactSigning.
Telemetría de inventario criptográfico (CBOM): Generar metadatos de qué algoritmos y longitudes usa cada artefacto para auditar exposición cuántica.
Rotación asistida y dual-read: Soportar periodos de transición donde se verifica/descifra con suite anterior pero se firma/cifra solo con la nueva.
Política de kill-switch de algoritmos: Permitir deshabilitar familias obsoletas vía configuración firmada, no solo mediante recompilación.
Matriz rápida para priorizar
Idea	Ganancia cuántica / defensa	Coste / fricción
Híbrido X25519 + ML-KEM + HKDF	Alta	Media
Cabeceras AAD + criptoagilidad	Alta (largo plazo)	Baja
Ratcheting con renovación KEM	Alta (tráfico continuo)	Alta
Masking / side-channel hardening	Alta (entorno físico)	Muy alta
