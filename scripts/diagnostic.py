"""Stage the mobile diagnostic from a locally reproduced SDK. No HTTP server."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

from reproduce_sdk import OUTPUT, ROOT, verify

WASM = "wasm/quantumshield_web_bg.wasm"
CHECKS = ("build", "secureContext", "webCrypto", "wasm", "sdk", "agreement",
          "lengths", "cleanup", "worker")


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate diagnostic field")
    return fields


def check_report(report, expected):
    if (not isinstance(report, dict) or set(report) != set(expected) | {"checks", "passed"}
            or any(report[key] != value for key, value in expected.items())):
        raise ValueError("Unexpected report fields or different SDK build")
    checks = report["checks"]
    if not isinstance(checks, list) or len(checks) != len(CHECKS):
        raise ValueError("Incomplete diagnostic")
    for item, name in zip(checks, CHECKS):
        if (not isinstance(item, dict) or set(item) != {"name", "passed"}
                or item["name"] != name or item["passed"] is not True):
            raise ValueError(f"Check failed or missing: {name}")
    if report["passed"] is not True:
        raise ValueError("Diagnostic failed")


def stage(candidate, report_path, *, check=False):
    evidence = json.loads(OUTPUT.read_text())
    verify(evidence, candidate, ROOT)
    metadata = json.loads((ROOT / "packages/sdk/package.json").read_text())
    digest = evidence["first"]
    build = {"version": metadata["version"], "archiveSha256": digest["tgz"],
             "wasmSha256": digest["files"]["package/dist/" + WASM]}
    if report_path:
        with report_path.open("rb") as source:
            raw = source.read(8193)
        if len(raw) > 8192:
            raise ValueError("Oversized report")
        check_report(json.loads(raw, object_pairs_hook=unique_fields), build)
        print("Report matches the candidate. Confirm the physical device and OS separately.")
        return
    assets = {name: (ROOT / "apps/diagnostic" / name).read_bytes()
              for name in ("index.html", "main.js", "worker.js", "style.css")}
    assets["build.json"] = (json.dumps(build, indent=2) + "\n").encode()
    with tarfile.open(candidate, "r:gz") as archive:
        for name in ("index.js", "wasm/quantumshield_web.js", WASM, "LICENSE"):
            member = "package/" + ("" if name == "LICENSE" else "dist/") + name
            data = archive.extractfile(member).read()
            if sha256(data).hexdigest() != digest["files"][member]:
                raise ValueError("Archive changed during staging")
            assets["sdk/" + name] = data
    output, digest = write_bundle(ROOT / "target", assets, check=check)
    print(output.relative_to(ROOT), digest)


def existing_file(path, data):
    if path.is_symlink():
        raise ValueError(f"Unexpected link at {path}")
    if not path.exists():
        return False
    info = path.stat()
    if (not path.is_file() or info.st_nlink != 1 or info.st_size != len(data)
            or path.read_bytes() != data):
        raise ValueError(f"Conflicting diagnostic file at {path}")
    return True


def check_directory(directory, assets):
    # Walk only known directories. Never descend into an unexpected entry.
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError(f"Unsafe diagnostic directory at {directory}")
    expected = {name.split("/", 1)[0] for name in assets}
    if {entry.name for entry in directory.iterdir()} != expected:
        raise ValueError(f"Unexpected or missing diagnostic entries in {directory}")
    for name in sorted(expected):
        path = directory / name
        if name in assets:
            if not existing_file(path, assets[name]):
                raise ValueError(f"Missing diagnostic file at {path}")
        else:
            prefix = name + "/"
            check_directory(path, {key[len(prefix):]: data for key, data in assets.items()
                                   if key.startswith(prefix)})


def write_bundle(target, assets, *, check=False):
    # Asset names are fixed by stage(). The package version never enters a path.
    if target.is_symlink() or not target.is_dir():
        raise ValueError("Unsafe target directory")
    directory = target / "diagnostic"
    reuse = directory.is_symlink() or directory.exists()
    if reuse:
        check_directory(directory, assets)
    stream = BytesIO()
    with ZipFile(stream, "w") as archive:
        for name in sorted(assets):
            entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, assets[name])
    payload = stream.getvalue()
    digest = sha256(payload).hexdigest()
    output = target / f"diagnostic-{digest}.zip"
    have_zip = existing_file(output, payload)
    if reuse and have_zip:
        return output, digest
    if check:
        raise ValueError("Missing staged diagnostic directory or ZIP")
    with TemporaryDirectory(dir=target) as tmp:
        if not reuse:
            fresh = Path(tmp) / "diagnostic"
            for name, data in assets.items():
                dest = fresh / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
            check_directory(fresh, assets)
            fresh.rename(directory)
        if not have_zip:
            staged = Path(tmp) / "bundle.zip"
            staged.write_bytes(payload)
            output.hardlink_to(staged)
    return output, digest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--report", type=Path)
    mode.add_argument("--check", action="store_true", help="Compare existing staging without writing")
    args = parser.parse_args()
    stage(args.candidate, args.report, check=args.check)
