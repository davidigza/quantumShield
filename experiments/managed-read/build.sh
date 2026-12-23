#!/bin/sh
set -eu
cd "$(dirname "$0")"
export CARGO_TARGET_DIR="$PWD/target"
cargo fmt --all --check
cargo clippy --frozen --all-targets -- -D warnings
cargo test --frozen
cargo test --frozen --example record
cargo build --frozen --example record
cargo clippy --frozen --target wasm32-unknown-unknown --lib -- -D warnings
cargo build --frozen --release --target wasm32-unknown-unknown --lib
cli="${WASM_BINDGEN:-../../target/verified-tools/wasm-bindgen-0.2.130/wasm-bindgen}"
python3 -B - "$cli" <<'PY'
from hashlib import sha256
from pathlib import Path
import sys
sys.path.insert(0, '../../scripts')
from bindgen_release import PINS
if sha256(Path(sys.argv[1]).read_bytes()).hexdigest() not in {record[1] for record in PINS.values()}:
    raise SystemExit('Expected pinned wasm-bindgen')
PY
"$cli" target/wasm32-unknown-unknown/release/qs_managed_read_trial.wasm --target web --out-dir target/web --out-name policy
../../node_modules/.bin/tsc -p .
