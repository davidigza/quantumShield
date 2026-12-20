"""Generate separate CycloneDX 1.6 component lists from freshly verified inputs."""
import argparse
from base64 import b64decode
import json
from pathlib import Path
from urllib.parse import quote

from check_npm import enforce
from inventory import report, sha256

WASM = "packages/sdk/dist/wasm/quantumshield_web_bg.wasm"


def component(item):
    npm = "path" in item
    name = item["path"].removeprefix("node_modules/") if npm else item["name"]
    version = item["version"]
    ecosystem = "npm" if npm else "cargo"
    ref = f"{ecosystem}:{name}@{version}"
    result = {"type": "library", "name": name, "version": version, "bom-ref": ref,
              "properties": [{"name": "quantumshield:scope", "value": item["scope"]}]}
    if item["license"]:
        result["licenses"] = [{"expression": item["license"]}]
    if npm or item["source"] != "workspace":
        result["purl"] = f"pkg:{ecosystem}/{quote(name)}@{quote(version, safe='')}"
        if npm:
            checksum = b64decode(item["integrity"].removeprefix("sha512-"), validate=True).hex()
            result["hashes"] = [{"alg": "SHA-512", "content": checksum}]
        else:
            result["hashes"] = [{"alg": "SHA-256", "content": item["sha256"]}]
    return result


def document(file, checksum, items):
    components = sorted(map(component, items), key=lambda c: c["bom-ref"])
    enforce(components and len({c["bom-ref"] for c in components}) == len(components),
            "Empty or ambiguous component list")
    return {
        "bomFormat": "CycloneDX", "specVersion": "1.6", "version": 1,
        "metadata": {"component": {"type": "file", "name": file,
                                   "hashes": [{"alg": "SHA-256", "content": checksum}]}},
        "components": components,
    }


def documents(data):
    wasm = [p for p in data["cargo"] if p["scope"] in {"wasm-normal", "wasm-build"}]
    return {
        "wasm-build": document(WASM, data["sha256"][WASM], wasm),
        "npm-dev": document("package-lock.json", data["sha256"]["package-lock.json"], data["npm"]),
    }


def emit(data, directory, check=False):
    for name, bom in documents(data).items():
        path = directory / (name + ".cdx.json")
        payload = (json.dumps(bom, sort_keys=True, indent=2) + "\n").encode()
        if check:
            if not path.is_file() or path.read_bytes() != payload:
                raise ValueError(f"Missing or stale component list: {name}")
        else:
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(payload)
        print(path, len(bom["components"]), "components", sha256(path))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare existing bytes without writing files")
    args = parser.parse_args()
    emit(report(), Path("target"), args.check)
