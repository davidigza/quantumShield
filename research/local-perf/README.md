# Local record measurements

After correctness gates pass, run on an idle macOS or Linux machine with cached dependencies, Python 3.10+, Cargo and rustc. From the repository root:

```sh
python3 research/local-perf/run.py >target/local-perf.jsonl
```

Create target first if absent. Use `--smoke` for fixture verification only. The runner compiles the separate records workspace with its frozen lock and the synthetic feature. No package or network service is started.

Each size and workload gets a fresh process. Peak RSS includes runtime, buffers and allocator overhead for the entire worker. Process time includes startup, setup, warm-up, checks, output transfer and teardown. First calls are reported separately after setup. Steady state excludes the first 20 iterations, uses 200 paired calls, nearest-rank p95 and throughput calculated from arithmetic mean latency. It excludes result checks, final drops and output serialization. No network or browser transfers are measured.

Rust times real record operations including ephemeral local key wrapping. Nested wrap and unwrap timings include the synthetic authorization callback. The core estimates subtract each nested callback from its own enclosing interval, retaining instrumentation overhead. A single context advances revision on each write. Python times a separate in-memory SQLite fixture with one equal-sized synthetic blob, including Python binding, copying and per-write autocommit. This omits envelope overhead, persistent storage, contention and durable synchronization. Do not sum these measurements or infer remote provider performance, security properties or production capacity.
