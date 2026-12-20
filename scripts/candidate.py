"""Build and verify a local SDK archive. Never publish or sign it."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from reproduce_sdk import RC2_TGZ, RC3_TGZ, ROOT, check_digest, run
from sdk_policy import check_package


def main():
    sdk = ROOT / "packages/sdk"
    check_package(ROOT)
    version = json.loads((sdk / "package.json").read_bytes())["version"]
    if (ROOT / "dist").is_symlink():
        raise ValueError("Unexpected dist link")
    (ROOT / "target").mkdir(exist_ok=True)
    (ROOT / "dist").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT / "target") as tmp:
        pack, = json.loads(run(Path(tmp), "npm", "pack", str(sdk), "--offline",
                               "--ignore-scripts", "--json"))
        name = pack["filename"]
        if Path(name).name != name or name != f"quantumshield-sdk-{version}.tgz":
            raise ValueError("Unexpected archive name")
        archive = Path(tmp) / name
        dest = ROOT / "dist" / name
        payload = archive.read_bytes()
        if dest.is_symlink() or (dest.exists() and
                                 (not dest.is_file() or dest.read_bytes() != payload)):
            raise ValueError("Existing archive differs or is unsafe. Preserve it and review the version.")
        expected = {"0.1.0-rc.2": RC2_TGZ, "0.1.0-rc.3": RC3_TGZ}.get(version)
        if expected is None:
            raise ValueError("Review the new candidate version and digest before staging")
        check_digest(sha256(payload).hexdigest(), expected)
        options = ["--expected-sha256", expected]
        subprocess.run([sys.executable, "-B", "scripts/reproduce_sdk.py",
                        "--candidate", archive, *options], cwd=ROOT, check=True)
        if archive.read_bytes() != payload:
            raise ValueError("Archive changed during verification")
        if not dest.exists():
            dest.hardlink_to(archive)
        print("Private local candidate", dest.relative_to(ROOT))


if __name__ == "__main__":
    main()
