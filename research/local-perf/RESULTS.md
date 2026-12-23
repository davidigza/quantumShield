# Local synthetic measurements · 2026-12-23

See [method and reproduction](README.md). Local working tree based on 4b4f57a. Environment and sample parameters follow.

```json
{
  "system": "macOS-27.3-arm64-arm-64bit-Mach-O",
  "arch": "arm64",
  "python": "3.15.2",
  "sqlite": "3.54.1",
  "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)",
  "cargo": "cargo 1.100.1 (3acc79c0c 2026-11-05)",
  "flags": "--release --frozen --features synthetic, rustc -O",
  "warmup": 20,
  "samples": 200,
  "smoke": false
}
```

Peak RSS repeats per process. Core times are paired estimates excluding the measured provider call. SQLite is in memory.

| Bytes | Operation | Median µs | p95 µs | Ops/s | Peak RSS MiB |
| ---: | --- | ---: | ---: | ---: | ---: |
| 64 | encrypt | 5.709 | 5.833 | 173925.7 | 1.91 |
| 64 | wrap | 2.708 | 2.750 | 367393.8 | 1.91 |
| 64 | core_encrypt | 3.000 | 3.084 | 330283.2 | 1.91 |
| 64 | decrypt | 4.750 | 4.834 | 209651.7 | 1.91 |
| 64 | unwrap | 2.459 | 2.500 | 404068.2 | 1.91 |
| 64 | core_decrypt | 2.292 | 2.375 | 435732.7 | 1.91 |
| 64 | upsert | 0.792 | 0.875 | 1247800.8 | 22.44 |
| 64 | select | 0.542 | 0.625 | 1824334.8 | 22.44 |
| 4096 | encrypt | 22.167 | 26.084 | 44165.9 | 1.94 |
| 4096 | wrap | 1.708 | 2.375 | 568189.9 | 1.94 |
| 4096 | core_encrypt | 20.459 | 23.709 | 47888.3 | 1.94 |
| 4096 | decrypt | 21.625 | 24.333 | 45469.7 | 1.94 |
| 4096 | unwrap | 1.625 | 1.833 | 600905.6 | 1.94 |
| 4096 | core_decrypt | 20.001 | 22.500 | 49192.0 | 1.94 |
| 4096 | upsert | 1.708 | 1.791 | 585079.3 | 22.45 |
| 4096 | select | 0.833 | 0.875 | 1202356.6 | 22.45 |
| 65536 | encrypt | 304.479 | 342.875 | 3216.6 | 2.33 |
| 65536 | wrap | 2.208 | 2.584 | 442644.4 | 2.33 |
| 65536 | core_encrypt | 302.167 | 340.709 | 3240.1 | 2.33 |
| 65536 | decrypt | 301.709 | 336.208 | 3239.3 | 2.33 |
| 65536 | unwrap | 1.666 | 2.208 | 583524.2 | 2.33 |
| 65536 | core_decrypt | 300.042 | 334.583 | 3257.4 | 2.33 |
| 65536 | upsert | 7.208 | 7.375 | 138693.1 | 22.62 |
| 65536 | select | 3.125 | 3.250 | 321261.9 | 22.62 |
| 1048576 | encrypt | 4830.417 | 5542.791 | 200.6 | 6.98 |
| 1048576 | wrap | 2.042 | 5.125 | 387410.0 | 6.98 |
| 1048576 | core_encrypt | 4828.083 | 5537.916 | 200.7 | 6.98 |
| 1048576 | decrypt | 4860.458 | 5825.167 | 200.7 | 6.98 |
| 1048576 | unwrap | 1.917 | 3.750 | 449102.1 | 6.98 |
| 1048576 | core_decrypt | 4858.437 | 5821.083 | 200.8 | 6.98 |
| 1048576 | upsert | 96.375 | 270.042 | 8844.0 | 31.88 |
| 1048576 | select | 39.166 | 52.542 | 22883.1 | 31.88 |
