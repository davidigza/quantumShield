#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p target
export GOTOOLCHAIN=local GOENV=off GOPROXY=off CGO_ENABLED=0
export HOME="$PWD/target/go-home" GOCACHE="$PWD/target/go-cache"
go="${GO:-../../target/pq15-tool/go/bin/go}"
test "$("$go" env GOVERSION)" = go1.26.12
"$go" vet browser-tls/main.go
"$go" build -trimpath -o target/browser-tls browser-tls/main.go
node browser-tls/check.mjs
if [ "${1:-}" = "--firefox" ]; then node browser-tls/positive.mjs; fi
if [ "${1:-}" = "--records" ]; then node browser-tls/positive.mjs --records; fi
if [ "${1:-}" = "--formats" ]; then
  for kind in text json bytes; do
    echo "Firefox $kind"
    node browser-tls/positive.mjs --bytes "$kind"
  done
fi
if [ "${1:-}" = "--loss" ]; then node browser-tls/positive.mjs --bytes json --loss; fi
