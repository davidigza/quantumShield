#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
(cd enterprise/records && cargo build --frozen --features synthetic --example test_host)
node_modules/.bin/tsc -p enterprise/web --noEmit false --outDir target/enterprise-web
PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/target/browsers}" node enterprise/web/demo.mjs "$@"
