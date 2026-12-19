"""Check the private SDK inputs before packaging or verifying a candidate."""
import json
from pathlib import Path


def check_package(root):
    sdk = root / "packages/sdk"
    metadata = json.loads((sdk / "package.json").read_bytes())
    if (metadata.get("name") != "@quantumshield/sdk" or metadata.get("private") is not True
            or metadata.get("license") != "Apache-2.0"
            or (sdk / "LICENSE").read_bytes() != (root / "LICENSE").read_bytes()):
        raise ValueError("Check SDK identity, privacy and license")
    for field in ("dependencies", "optionalDependencies", "peerDependencies",
                  "bundledDependencies", "bundleDependencies", "scripts", "bin"):
        if field in metadata:
            raise ValueError(f"Review unexpected SDK field {field}")


if __name__ == "__main__":
    check_package(Path(__file__).resolve().parents[1])
