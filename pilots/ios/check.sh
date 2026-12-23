#!/bin/sh
# Offline host and unsigned build checks. No simulator boot, install or signing.
set -eu
cd "$(dirname "$0")/../.."
sh pilots/ios/test.sh
python3 -B pilots/ios/test_worksheet.py
derived="$PWD/target/face/Derived"
for platform in iOS 'iOS Simulator'; do
  xcodebuild -quiet -project pilots/ios/FacePilot.xcodeproj -scheme FacePilot \
    -configuration Debug -destination "generic/platform=$platform" \
    -derivedDataPath "$derived" CODE_SIGNING_ALLOWED=NO \
    SWIFT_TREAT_WARNINGS_AS_ERRORS=YES build
done
python3 -B pilots/ios/verify_build.py "$derived/Build/Products"
