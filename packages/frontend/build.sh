#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
node_modules/.bin/tsc -p packages/frontend
mkdir -p target
npm --cache "$PWD/target/npm-cache" pack ./packages/frontend --offline --ignore-scripts --pack-destination target
