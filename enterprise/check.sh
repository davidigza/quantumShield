#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 -B security/records_inventory.py
(
  cd enterprise/records
  cargo fmt --all --check
  cargo clippy --frozen --all-targets -- -D warnings
  cargo test --frozen
  cargo clippy --frozen --all-features --all-targets -- -D warnings
  cargo test --frozen --features synthetic
  RUSTDOCFLAGS="-D warnings" cargo doc --frozen --no-deps
  cargo build --frozen --features synthetic --example test_host
)
node_modules/.bin/tsc -p enterprise/web --noEmit false --outDir target/enterprise-web
node enterprise/web/test.mjs
PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/target/browsers}" node enterprise/web/bridge.mjs
PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/target/browsers}" node enterprise/web/demo.mjs --test
