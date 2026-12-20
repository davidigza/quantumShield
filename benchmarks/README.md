# Historical ML-KEM-768 baseline · 2026-12-19

See the [RC3 measurements](rc3.md) for the current candidate. The original browser run below used experimental.2.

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

## Five-process series · 2026-12-19

From the repository root, build and [verify the SDK](../docs/reproducibility.md) first. Use an otherwise idle machine. No browser is launched.

```sh
python3 -B benchmarks/test_repeat.py
python3 -B benchmarks/repeat.py >target/local-performance.json
```

The driver builds the locked native example offline in release mode. It then alternates one native process with one Node process five times, with no overlapping processes. Each checks synthetic agreement before warming up and sampling. The JSON records tool versions, host information, input hashes, each process's quantiles in nanoseconds, and the range and median of each quantile. Node initialization starts with JS imported and WASM bytes loaded. It excludes process startup and disk I/O. Use a successful exit before consuming the report.

Same Apple M4 host and versions as above. Each table entry gives the median of five process results in microseconds followed by the observed range. These are process summaries, not pooled quantiles.

| Runtime | Operation | p50 median (min–max) | p95 median (min–max) |
| --- | --- | ---: | ---: |
| Native | Keygen | 6.875 (6.875–21.250) | 7.792 (7.041–21.833) |
| Native | Parse and encapsulate | 7.541 (7.500–18.625) | 7.708 (7.583–22.208) |
| Native | Decapsulate | 4.500 (4.500–9.625) | 4.542 (4.542–9.833) |
| Node WASM | Keygen | 19.792 (19.625–21.125) | 24.875 (24.250–26.250) |
| Node WASM | Parse and encapsulate | 23.791 (23.625–25.000) | 30.625 (29.250–31.333) |
| Node WASM | Decapsulate | 20.959 (20.167–21.208) | 23.541 (23.458–24.667) |

Median Node initialization was 8.193 ms (7.947–9.538). The native results varied widely. Scheduling, core assignment, frequency, system load and thermal state were uncontrolled. The cause of the variation is unknown. These measurements do not establish an improvement over the single run or a release threshold.

## Offline browser series

Build and verify the SDK first. Use the same Playwright browser cache as the interoperability suite. Run separately from other measurements.

```sh
PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" node benchmarks/browser.mjs >target/browser-offline.json
```

Local run on 2026-12-19, Apple M4 with 16 GiB, Node 24.22.0, Playwright 1.66.1, SDK experimental.2. The 81,014-byte WASM matched the SDK hash in STATUS.md. Each engine runs headless with an offline browser context, blocked service workers and no listening socket. The SDK imports the generated glue through a data URL. WASM bytes are unchanged. This measures local module import, data URL decoding via fetch and initialization. It excludes process startup, navigation, HTTP delivery and Playwright argument transfer.

All 40 fresh pages per engine checked synthetic agreement. Engine caches may persist across pages. On the final page each operation had 1,024 warmups and 100 batches of 128 calls. Key generation includes disposal, encapsulation reuses a public key with fresh randomness and decapsulation repeats a single ciphertext. Secret arrays are cleared in the measured calls.

| Engine | Total startup ms | Keygen µs | Parse and encapsulate µs | Decapsulate µs |
| --- | ---: | ---: | ---: | ---: |
| Chromium 161.0.8219.4 | 1.9 / 2.0 | 17.97 / 18.75 | 23.44 / 24.22 | 20.31 / 21.09 |
| Firefox 162.0.1 | 4 / 5 | 23.44 / 31.25 | 31.25 / 31.25 | 23.44 / 31.25 |
| WebKit 27.2 | 2 / 2 | 15.63 / 23.44 | 23.44 / 31.25 | 23.44 / 23.44 |

Each cell gives nearest-rank p50 / p95 over pages for startup and over batch means for operations. No cross-origin isolation was active. Timer resolution limits interpretation. Firefox reported zero elapsed time for 20 of 40 fetches and WebKit for 33 of 40 initializations. The report retains zeros. All total startup and operation batch durations were positive. These observations cannot establish Safari, mobile, deployment latency or security properties.
