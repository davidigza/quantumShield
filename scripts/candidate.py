"""Build and verify a local SDK archive. Never publish or sign it."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from reproduce_sdk import ROOT, run
from sdk_policy import check_package


def main():
    sdk = ROOT / "packages/sdk"
    check_package(ROOT)
    (ROOT / "target").mkdir(exist_ok=True)
    (ROOT / "dist").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT / "target") as tmp:
        pack, = json.loads(run(Path(tmp), "npm", "pack", str(sdk), "--offline",
                               "--ignore-scripts", "--json"))
        name = pack["filename"]
        if Path(name).name != name or not name.endswith(".tgz"):
            raise ValueError("Unexpected archive name")
        archive = Path(tmp) / name
        subprocess.run([sys.executable, "-B", "scripts/reproduce_sdk.py",
                        "--candidate", archive], cwd=ROOT, check=True)
        dest = ROOT / "dist" / name
        if dest.exists():
            if dest.read_bytes() != archive.read_bytes():
                raise ValueError("Existing archive differs. Preserve it and review the version.")
        else:
            dest.hardlink_to(archive)
        print("Private local candidate", dest.relative_to(ROOT))


if __name__ == "__main__":
    main()
