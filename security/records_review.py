"""Rehearse private record assessment from a fixed local source set. Never upload."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import tarfile
import tempfile

from verify_npm import archive_path

ROOT = Path(__file__).resolve().parents[1]
FILES = """
LICENSE package.json package-lock.json deny.toml .github/workflows/enterprise.yml
ARCHITECTURE.md SECURITY.md THREAT_MODEL.md docs/decisions/0003-enterprise.md
security/audit/RECORDS.md security/records_review.py security/test_records_review.py
security/records_inventory.py security/test_records_inventory.py
security/inventory.py security/check_npm.py security/verify_files.py security/verify_npm.py
enterprise/FLOW.md enterprise/demo.sh enterprise/web/demo.html enterprise/web/demo.ts
enterprise/web/demo.mjs enterprise/web/pipe.mjs
enterprise/README.md enterprise/check.sh enterprise/records-inventory.json
enterprise/records/Cargo.toml enterprise/records/Cargo.lock
enterprise/records/src/lib.rs enterprise/records/src/kms.rs enterprise/records/src/policy.rs
enterprise/records/src/transaction.rs enterprise/records/src/receipt.rs
enterprise/records/src/synthetic.rs enterprise/records/src/synthetic/interop.rs
enterprise/records/examples/test_host.rs
enterprise/records/tests/basic.rs enterprise/records/tests/guard.rs
enterprise/records/tests/journal.rs enterprise/records/tests/journal_peer.py
enterprise/records/tests/kms.rs enterprise/records/tests/peer.mjs enterprise/records/tests/policy.rs
enterprise/records/tests/receipt.rs enterprise/records/tests/restart.rs
enterprise/records/tests/support/mod.rs enterprise/records/tests/transaction.rs
enterprise/web/README.md enterprise/web/bridge.mjs enterprise/web/client.ts
enterprise/web/contract.ts enterprise/web/test.mjs enterprise/web/tsconfig.json
""".split()
STEPS = (
    "npm ci --offline --ignore-scripts --no-audit --no-fund",
    "python3 -B security/verify_npm.py",
    "python3 -B security/test_records_inventory.py",
    "python3 -B security/test_records_review.py",
    "sh enterprise/check.sh",
)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def snapshot(root, destination=None):
    hashes = {}
    for name in FILES:
        path = root
        for part in name.split("/"):
            if part in ("", ".", "..") or "\\" in part or ":" in part:
                raise ValueError("Invalid scope path")
            path = path / part
            if path.is_symlink():
                raise ValueError("Unexpected link in scope")
        if name in hashes or not path.is_file() or path.stat().st_nlink != 1:
            raise ValueError(f"Expected one regular file for {name}")
        data = path.read_bytes()
        hashes[name] = sha(data)
        if destination:
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    # Check coverage without including arbitrary user files in the report.
    for folder, dirs, names in os.walk(root / "enterprise", onerror=raise_walk_error):
        base = Path(folder)
        if base == root / "enterprise/records" and "target" in dirs:
            dirs.remove("target")
        if any((base / d).is_symlink() for d in dirs) or any(
                (base / n).relative_to(root).as_posix() not in hashes for n in names):
            raise ValueError("Review unlisted enterprise inputs")
    return hashes


def raise_walk_error(error):
    raise error


def verify_commit(root, revision, sources):
    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", *args], cwd=root)

    if not re.fullmatch(r"[a-f0-9]{40}|[a-f0-9]{64}", revision):
        raise ValueError("Expected full commit ID")
    if git("cat-file", "-t", revision).strip() != b"commit":
        raise ValueError("Expected a commit")
    actual = {}
    for entry in git("ls-tree", "-rz", revision, "--", "enterprise", *sources).split(b"\0"):
        if not entry:
            continue
        meta, name = entry.decode().split("\t", 1)
        mode, kind, oid = meta.split()
        if name not in sources or kind != "blob" or mode not in ("100644", "100755"):
            raise ValueError("Unexpected entry in review commit")
        actual[name] = sha(git("cat-file", "blob", oid))
    if actual != sources:
        raise ValueError("Review sources differ from commit")


def engine_versions(entries):
    # The bridge uses Playwright's default headless Chromium shell.
    names = {"chromium-headless-shell": "chromium", "firefox": "firefox", "webkit": "webkit"}
    versions = {}
    for entry in entries:
        engine = names.get(entry["name"])
        if engine is None:
            continue
        version = entry.get("browserVersion")
        if engine in versions or not isinstance(version, str) or not re.fullmatch(r"[0-9]+(?:[.][0-9]+){1,3}", version):
            raise ValueError("Invalid browser version metadata")
        versions[engine] = version
    if set(versions) != set(names.values()):
        raise ValueError("Missing browser version metadata")
    return versions


def locked_engines():
    lock = json.loads((ROOT / "package-lock.json").read_bytes())
    integrity = lock["packages"]["node_modules/playwright-core"]["integrity"]
    cache = Path(subprocess.check_output(["npm", "config", "get", "cache"], cwd=ROOT, text=True).strip())
    with tarfile.open(archive_path(cache, integrity), "r:gz") as archive:
        manifest = archive.getmember("package/browsers.json")
        if not manifest.isfile() or manifest.size > 65536:
            raise ValueError("Invalid Playwright browser manifest")
        return engine_versions(json.load(archive.extractfile(manifest))["browsers"])


def check_observed(stage, expected):
    observed = stage / "target/enterprise-web/engines.json"
    if observed.is_symlink() or not observed.is_file() or observed.stat().st_size > 512:
        raise ValueError("Missing or invalid browser observations")
    if json.loads(observed.read_bytes()) != expected:
        raise ValueError("Observed browser versions differ from locked Playwright")


def describe(sources, revision):
    versions = {tool: subprocess.check_output([tool, "--version"], text=True).strip()
                for tool in ("rustc", "cargo", "node", "npm", "python3")}
    versions["sqlite"] = subprocess.check_output(
        ["python3", "-I", "-c", "import sqlite3; print(sqlite3.sqlite_version)"], text=True).strip()
    return dict(schema=2, browsers=locked_engines(), purpose="Internal rehearsal only. No release or disclosure approval.",
                revision=revision, sources=sources, tools=versions, system=platform.system(),
                machine=platform.machine(), passed=list(STEPS))


def rehearse(root, stage, revision):
    sources = snapshot(root, stage)
    if revision is not None:
        verify_commit(root, revision, sources)
    env = os.environ.copy()
    env.setdefault("PLAYWRIGHT_BROWSERS_PATH", str(root / "target/browsers"))
    # macOS protects special folders created in a browser home from removal.
    # Reuse the normal test-only home outside the disposable source copy.
    env["QS_RECORDS_BROWSER_HOME"] = str(root / "target/browser-home")
    env["QS_RECORDS_CAPTURE_ENGINES"] = "1"
    env["CARGO_TARGET_DIR"] = str(stage / "enterprise/records/target")
    for command in STEPS:
        subprocess.run(command.split(), cwd=stage, env=env, check=True)
    if snapshot(stage) != sources or snapshot(root) != sources:
        raise ValueError("Review inputs changed during checks")
    report = describe(sources, revision)
    check_observed(stage, report["browsers"])
    return report


def encode(report):
    return (json.dumps(report, sort_keys=True, indent=2) + "\n").encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare existing evidence without running tests")
    parser.add_argument("--revision", help="Require every scoped file to match this full commit ID")
    args = parser.parse_args()
    target = ROOT / "target"
    if target.is_symlink():
        raise ValueError("Unexpected target link")
    target.mkdir(exist_ok=True)
    output = target / "records-review.json"
    if output.is_symlink():
        raise ValueError("Unexpected evidence link")
    if args.check:
        sources = snapshot(ROOT)
        if args.revision is not None:
            verify_commit(ROOT, args.revision, sources)
        payload = encode(describe(sources, args.revision))
        if output.read_bytes() != payload:
            raise ValueError("Stale or mismatched local evidence")
    else:
        with tempfile.TemporaryDirectory(dir=target) as tmp:
            stage = Path(tmp)
            payload = encode(rehearse(ROOT, stage, args.revision))
        with tempfile.TemporaryDirectory(dir=target) as tmp:
            candidate = Path(tmp) / "report.json"
            candidate.write_bytes(payload)
            candidate.replace(output)
    print("Private records review", args.revision or "UNVERIFIED", sha(payload))


if __name__ == "__main__":
    main()
