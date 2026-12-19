# ML-KEM-768 ACVP samples

Public [NIST ACVP-Server fixtures](https://github.com/usnistgov/ACVP-Server/tree/c719d09ba78c58c8a2083f0967c23fafb2e088bc/gen-val/json-files), revision c719d09ba78c58c8a2083f0967c23fafb2e088bc. These are synthetic inputs including test seeds and expanded keys. Never use them outside tests.

Run `python3 -B test-vectors/extract.py --check` from the root to compare the tracked fixture with all four pinned inputs without writing files. The script checks SHA-256 before extraction and accepts cached originals from target/acvp. Missing inputs are downloaded from the pinned revision unless you add `--offline`. A mismatched cache entry fails the check. Omit `--check` only for intentional regeneration and review the resulting diff.

Rows contain operation, tcId and lowercase fields in the order specified by the extractor. The original ML-KEM keyGen and encapDecap modes have separate test IDs.

The native ACVP integration test exercises 25 key generations including both encodings, 25 encapsulations, 10 decapsulations and 10 checks of each key type. The provider's deprecated expanded private-key interface is isolated to that test. The SDK runs the ten public-key cases and nondeterministic cross-provider tests. The separate tests/acvp harness runs the same 80 provider cases on WASM under Node and Playwright engines. The SDK package excludes that harness. This is sample coverage, not CAVP certification.
