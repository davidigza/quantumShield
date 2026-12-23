"""Recheck a locally prepared SDK and its consumers without restaging evidence."""
import os
import subprocess
import sys

from audit_inventory import ARCHIVE, PIN, ROOT, file_digest

PYTHON = (sys.executable, "-B")
EVIDENCE = (
    ARCHIVE, "target/sdk-reproducibility.json", "target/attribution-review.json",
    "target/wasm-build.cdx.json", "target/npm-dev.cdx.json", "target/crypto-inventory.json",
)
CHECKS = (
    (*PYTHON, "scripts/sdk_policy.py"),
    (*PYTHON, "security/verify_npm.py"),
    (*PYTHON, "test-vectors/extract.py", "--offline", "--check"),
    (*PYTHON, "scripts/reproduce_sdk.py", "--verify-only", "--candidate", ARCHIVE,
     "--expected-sha256", PIN),
    (*PYTHON, "security/review_bundle.py", ARCHIVE, "--check"),
    (*PYTHON, "security/cbom.py", "--check"),
    (*PYTHON, "scripts/diagnostic.py", ARCHIVE, "--check"),
    ("cargo", "test", "--frozen", "-p", "quantumshield-core"),
    ("cargo", "test", "--frozen", "--workspace", "--all-features"),
    ("npm", "run", "test:package", "--", "--browser", "--candidate-dir=dist"),
    ("npm", "run", "test:lifecycle"),
    ("npm", "run", "test:browsers"),
    ("npm", "run", "test:diagnostic"),
)


def snapshot():
    return {name: file_digest(ROOT, name) for name in EVIDENCE}


def replay():
    env = dict(os.environ, CARGO_NET_OFFLINE="true", npm_config_offline="true",
               npm_config_audit="false", npm_config_fund="false")
    env.setdefault("PLAYWRIGHT_BROWSERS_PATH", str(ROOT / "target/browsers"))
    before = snapshot()
    if before[ARCHIVE] != PIN:
        raise ValueError("Unexpected local SDK archive")
    for command in CHECKS:
        print("+", *command, flush=True)
        subprocess.run(command, cwd=ROOT, env=env, check=True)
    if snapshot() != before:
        raise ValueError("Candidate evidence changed during replay")
    print("Local SDK replay passed", PIN)


if __name__ == "__main__":
    replay()
