# Private SDK 0.1.0-rc.2 · 2026-12-20

Local Apple M4, 16 GiB, macOS ARM64, Rust 1.100.1, Node 24.22.0 and Playwright 1.66.1. The [candidate](../security/audit/TEST_EVIDENCE.md) contains an 80,998-byte WASM module (24,201 bytes gzip). Its SHA-256 was `5215b1da8083306ab44b9d3c1b3cae67bebaa436b2f928976d5a81cb0645e2fb`. The previous [historical baseline](README.md) measured a different module.

With the [verified build and its manifest](../docs/reproducibility.md) available, run the following from the repository root on an otherwise idle machine.

```sh
python3 -B -m unittest discover -s benchmarks
PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" python3 -B benchmarks/candidate.py \
  dist/quantumshield-sdk-0.1.0-rc.2.tgz \
  --expected-sha256 4fa318bb6a37b22ce1f5f99cfb210e8b5e0a4f88e6c000d3bae4875c9f38a079 \
  >target/rc2-performance.json
```

The runner checks the archive and local files before measurement, between the process and browser series and after both series. It compares the measured SDK entry, generated glue and WASM digests to the archive members. Browser data URL substitution happens after reading those source bytes. The native executable is built separately from the same workspace. Require a zero exit status before using the report.

## Native and Node

Each cell gives the median of five process p50s and the median of five process p95s in microseconds. Each operation had 50 warmups and 500 timed calls per process. Agreement was checked before sampling. The native process key generation medians ranged from 6.875 to 14.792 µs. Node initialization with bytes loaded took a median 8.209 ms across the five processes.

| Runtime | Key generation | Parse and encapsulate | Decapsulate |
| --- | ---: | ---: | ---: |
| Rust release | 6.875 / 7.792 | 7.500 / 7.625 | 4.500 / 6.333 |
| Node WASM | 19.250 / 25.209 | 23.667 / 31.291 | 20.084 / 25.334 |

## Headless browser engines

Startup is p50 / p95 across 40 fresh pages per engine. It covers module import, data URL decoding via fetch and SDK initialization. It excludes launch, navigation and network delivery. Each page checked agreement. Operation columns show p50 / p95 of **batch means** on the final page, with 1,024 warmups and 100 batches of 128 calls per operation.

| Engine | Startup ms | Key generation µs | Parse and encapsulate µs | Decapsulate µs |
| --- | ---: | ---: | ---: | ---: |
| Chromium 161.0.8219.4 | 1.8 / 2.2 | 17.97 / 18.75 | 22.66 / 24.22 | 20.31 / 21.87 |
| Firefox 162.0.1 | 4 / 6 | 23.44 / 31.25 | 23.44 / 31.25 | 23.44 / 31.25 |
| WebKit 27.2 | 2 / 2 | 15.63 / 23.44 | 23.44 / 31.25 | 23.44 / 23.44 |

The runtime clears test secret arrays during timed operations. Key generation includes disposal. Encapsulation reuses the public key with fresh entropy. Decapsulation repeats one ciphertext. Timers were quantized without cross-origin isolation. Firefox recorded zero for 31 fetch phases and WebKit for 33 initialization phases. All total startup and operation batch durations were positive. Scheduling, frequency, thermals and cache state were uncontrolled. Do not infer individual browser request percentiles, mobile latency, security, or a speedup over earlier builds.
