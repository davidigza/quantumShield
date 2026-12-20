"""Measure one reviewed SDK archive and reject changes across the serial runs."""
from pathlib import Path
import argparse
import json
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from reproduce_sdk import OUTPUT, ROOT, check_digest, verify


def check_series(manifest, local, browsers, version):
    for name, path in (("sdk", "index.js"), ("glue", "wasm/quantumshield_web.js"),
                       ("wasm", "wasm/quantumshield_web_bg.wasm")):
        expected = manifest["first"]["files"]["package/dist/" + path]
        if local["sha256"][name] != expected or browsers[name + "Sha256"] != expected:
            raise ValueError(f"Different {name} bytes in measurements")
    if local["sha256"]["lock"] != manifest["inputs"]["Cargo.lock"]:
        raise ValueError("Different native lockfile")
    if browsers["sdk"] != version or local["tools"]["node"] != browsers["host"]["node"]:
        raise ValueError("Different SDK or Node version")
    if [row["engine"] for row in browsers["engines"]] != ["chromium", "firefox", "webkit"]:
        raise ValueError("Incomplete browser series")
    if any(len(local[engine]["runs"]) != 5 for engine in ("native", "node")):
        raise ValueError("Incomplete local series")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--expected-sha256", required=True)
    args = parser.parse_args()
    manifest = json.loads(OUTPUT.read_bytes())
    check_digest(manifest["first"]["tgz"], args.expected_sha256)
    verify(manifest, args.archive, ROOT)
    version = json.loads((ROOT / "packages/sdk/package.json").read_bytes())["version"]

    def measure(*args):
        data = subprocess.check_output(args, cwd=ROOT, timeout=600)
        verify(manifest, archive, ROOT)
        return json.loads(data)

    archive = args.archive.resolve()
    local = measure(sys.executable, "-B", "benchmarks/repeat.py")
    browsers = measure("node", "benchmarks/browser.mjs")
    check_series(manifest, local, browsers, version)
    print(json.dumps({"archiveSha256": args.expected_sha256, "local": local, "browser": browsers},
                     indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
