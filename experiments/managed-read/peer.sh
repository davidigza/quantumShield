#!/bin/sh
set -eu
cd "$(dirname "$0")"
export GOTOOLCHAIN=local GOENV=off GOPROXY=off CGO_ENABLED=0
export HOME="$PWD/target/go-home" GOCACHE="$PWD/target/go-cache"
go="${GO:-../../target/pq15-tool/go/bin/go}"
test "$("$go" env GOVERSION)" = go1.26.12
"$go" vet peer.go
"$go" build -trimpath -o target/peer peer.go
node peer.mjs
