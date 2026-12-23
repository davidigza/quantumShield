#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
mkdir -p target/face
xcrun swiftc -swift-version 6 -warnings-as-errors -module-cache-path target/face/cache \
  pilots/ios/Sources/Pilot.swift pilots/ios/Tests/Host.swift -o target/face/host-tests
target/face/host-tests
