# Private SDK 0.1.0-rc.3 · local measurements

The measured archive SHA-256 was `ea0946273ae1d22350a235e435706fb5b287b29e791c10977c18bcb69548b934`. The SDK WASM was 53,994 bytes (20,498 bytes gzip). The [RC2 baseline](rc2.md) used 80,998 bytes (24,201 bytes gzip). The new module omits debug names. This is a size comparison only.

Run from the root with a [verified local build](../docs/reproducibility.md) on an idle host.

```sh
python3 -B -m unittest discover -s benchmarks
PLAYWRIGHT_BROWSERS_PATH="$PWD/target/browsers" python3 -B benchmarks/candidate.py \
  dist/quantumshield-sdk-0.1.0-rc.3.tgz \
  --expected-sha256 ea0946273ae1d22350a235e435706fb5b287b29e791c10977c18bcb69548b934
```

On macOS ARM64 with Rust 1.100.1 and Node 24.22.0, each operation below shows p50 / p95 in microseconds. Native and Node cells use the median of each percentile across five separate process runs. Browser operation percentiles describe batch means. Startup is p50 / p95 in milliseconds across fresh pages with offline data URLs. It excludes browser launch and network delivery. See the [sampling procedure](rc2.md) for timer limitations. No mobile performance or runtime speedup is inferred.

| Runtime | Startup ms | Key generation µs | Parse and encapsulate µs | Decapsulate µs |
| --- | ---: | ---: | ---: | ---: |
| native | — | 6.875 / 7.083 | 7.541 / 7.584 | 4.500 / 4.625 |
| node | — | 19.667 / 25.209 | 23.750 / 30.875 | 20.292 / 24.417 |
| chromium 161.0.8219.4 | 1.70 / 1.90 | 17.97 / 18.75 | 22.66 / 24.22 | 20.31 / 21.09 |
| firefox 162.0.1 | 4.00 / 5.00 | 23.44 / 23.44 | 31.25 / 31.25 | 23.44 / 23.44 |
| webkit 27.2 | 2.00 / 2.00 | 15.62 / 23.44 | 23.44 / 31.25 | 23.44 / 23.44 |
