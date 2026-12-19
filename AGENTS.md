# QuantumShield product engineering

On main, work on the cryptographic product. The course lives on feature/lecciones. Preserve inherited course files pending owner approval. Do not mix labs or research with shipped code. Communicate with the owner in Spanish and write code and public technical documentation in English.

Read STATUS.md, ROADMAP.md, ARCHITECTURE.md, THREAT_MODEL.md, SECURITY.md and relevant decisions before changing behavior. Inspect Git and existing files first. Preserve user changes. Record evidence, limitations, decisions and next steps at the end. Use targeted changes with tests and maintain compatibility unless approved otherwise.

Maintain one safe Rust core on native and wasm32-unknown-unknown, minimal wasm-bindgen bindings and a strict TypeScript SDK. Verify standards and errata using primary sources. Prefer recognized implementations and established protocols. Keep research separate. Document assumptions, lifecycles, bounded inputs, entropy, implicit rejection and security boundaries. Never commit secrets, log sensitive data or add telemetry. No unsupported security, compliance, platform or performance claims.

Run applicable locked builds, formatting, Clippy, tests, official vectors, independent interoperability, Node and real browser checks. Treat failures as blockers. Do not disable tests. Review dependency provenance, advisories, licenses and package contents. Update status and changelog. Require independent assessment before production claims.

Ask before deleting work, destructive operations, system changes, global tool installs, major dependency risks, changes to public guarantees, license selection, commits, pushes, external disclosure or publication.
