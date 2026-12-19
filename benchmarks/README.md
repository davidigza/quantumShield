# ML-KEM-768 baseline · 2026-12-19

Single local run on Apple M4, 16 GiB, macOS 27.2.1 ARM64. Rust 1.100.1, Cargo default release, no custom CPU flags, wasm-pack 0.15.1 release without wasm-opt, wasm-bindgen 0.2.130, Node 24.22.0. After npm run build run the commands below.

```sh
cargo run --locked --release --example measure
node benchmarks/node.mjs
```

Each operation has 50 warm-ups and 500 sequential timed samples. Values in microseconds, nearest-rank median and p95. Keygen includes disposal. Encapsulation parses the same recipient public key each time and uses fresh randomness. Decapsulation repeats one ciphertext. Node includes the JS boundary, allocations and explicit secret clearing. Native includes drop. No subtraction for timer overhead.

| Operation | Native median | Native p95 | Node WASM median | Node WASM p95 |
| --- | ---: | ---: | ---: | ---: |
| Keygen | 18.583 | 21.625 | 20.209 | 25.542 |
| Parse and encapsulate | 18.667 | 22.375 | 25.625 | 33.500 |
| Decapsulate | 9.625 | 9.708 | 21.042 | 24.292 |

WASM 81,014 bytes, gzip 24,218 bytes. One Node initialization took 8.53 ms with bytes already loaded and JS imported. This is a local smoke baseline with uncontrolled scheduling and CPU frequency. Repeat across hosts and engines, measure cold starts, peak memory and transfers separately before setting budgets. No constant-time or comparative security conclusion follows.
