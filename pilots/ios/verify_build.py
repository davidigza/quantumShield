"""Inspect final unsigned app settings, including generated plist defaults."""
from pathlib import Path
import plistlib
import sys


def verify(products, platform):
    app = products / ("Debug-" + platform.lower()) / "FacePilot.app"
    with (app / "Info.plist").open("rb") as source:
        info = plistlib.load(source)
    if info.get("CFBundleSupportedPlatforms") != [platform]:
        raise ValueError("Unexpected build platform")
    if info.get("UIDeviceFamily") != [1] or info.get("MinimumOSVersion") != "17.0":
        raise ValueError("Review iPhone target and deployment floor")
    if info.get("UIApplicationSceneManifest", {}).get("UIApplicationSupportsMultipleScenes") is not False:
        raise ValueError("FacePilot requires a single scene")
    reason = info.get("NSFaceIDUsageDescription")
    if not isinstance(reason, str) or not reason.strip():
        raise ValueError("Missing Face ID purpose")
    if not (app / "FacePilot").is_file() or (app / "embedded.mobileprovision").exists():
        raise ValueError("Expected an app executable without a provisioning profile")


if __name__ == "__main__":
    for target in ("iPhoneOS", "iPhoneSimulator"):
        verify(Path(sys.argv[1]), target)
        print(target, "FacePilot settings verified")
