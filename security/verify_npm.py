"""Compare the flat npm installation with locked archives in a local npm cache."""
from base64 import b64decode
import json
from pathlib import Path
import re
import subprocess

from check_npm import enforce, inventory
from verify_files import digest, verify_files


def archive_path(cache, integrity):
    algorithm, value = integrity.split("-", 1)
    checksum = b64decode(value, validate=True)
    enforce(algorithm == "sha512" and len(checksum) == 64, "Unexpected integrity")
    key = checksum.hex()
    path = cache / "_cacache/content-v2/sha512" / key[:2] / key[2:4] / key[4:]
    enforce(path.is_file() and digest(path, algorithm) == checksum, "Missing or changed npm archive")
    return path


def package_bins(package, name, spec):
    # Call only after verify_files has matched the installed manifest to the archive.
    metadata = json.loads((package / "package.json").read_bytes())
    enforce(metadata.get("name") == name and metadata.get("version") == spec["version"],
            f"Package identity mismatch for {name}")
    declared = metadata.get("bin", {})
    if isinstance(declared, str):
        declared = {name.split("/")[-1]: declared}
    enforce(isinstance(declared, dict), f"Invalid executable declarations for {name}")
    normalized = {}
    for command, path in declared.items():
        enforce(re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_.-]*", command)
                and isinstance(path, str), f"Invalid executable declaration for {name}")
        relative = path.removeprefix("./")
        enforce("\\" not in relative and ":" not in relative and "\x00" not in relative
                and all(part not in ("", ".", "..") for part in relative.split("/")),
                f"Invalid executable path for {name}")
        normalized[command] = relative
    enforce(normalized == spec.get("bin", {}), f"Executable declarations differ for {name}")
    return normalized


def verify_install(root, packages, cache):
    modules = root / "node_modules"
    enforce(modules.is_dir() and not modules.is_symlink(), "Invalid node_modules")
    installed = set()
    for entry in modules.iterdir():
        enforce(not entry.is_symlink(), f"Unexpected link {entry}")
        if entry.name in {".package-lock.json", ".bin", ".vite"}:
            continue
        entries = entry.iterdir() if entry.name.startswith("@") else [entry]
        for package in entries:
            enforce(package.is_dir() and not package.is_symlink(), f"Unexpected package {package}")
            installed.add(package.relative_to(root).as_posix())
    enforce(installed <= packages.keys(), f"Untracked packages {installed - packages.keys()}")
    skipped = files = 0
    binaries = {}
    for path, spec in packages.items():
        if not path:
            continue
        enforce(re.fullmatch(r"node_modules/(?:@[\w.-]+/)?[\w-][\w.-]*", path),
                f"Review package layout {path}")
        if path not in installed:
            enforce(spec.get("optional") is True, f"Missing required package {path}")
            skipped += 1
            continue
        files += verify_files(root / path, archive_path(cache, spec["integrity"]), "package")
        package_name = path.removeprefix("node_modules/")
        for name, target in package_bins(root / path, package_name, spec).items():
            enforce(name not in binaries, f"Ambiguous executable {name}")
            binaries[name] = root / path / target

    bin_dir = modules / ".bin"
    if binaries or bin_dir.exists():
        enforce({x.name for x in bin_dir.iterdir()} == binaries.keys(), "Unexpected executable set")
    for name, expected in binaries.items():
        link = bin_dir / name
        enforce(link.is_symlink() and expected.is_file() and link.resolve() == expected.resolve()
                and expected.resolve().is_relative_to(modules.resolve()), f"Unexpected executable {name}")
    return len(installed), files, len(binaries), skipped


if __name__ == "__main__":
    lock = json.loads(Path("package-lock.json").read_text())
    inventory(lock)
    cache = Path(subprocess.check_output(["npm", "config", "get", "cache"], text=True).strip())
    packages, files, bins, skipped = verify_install(Path.cwd(), lock["packages"], cache)
    print(f"Verified {packages} archives, {files} files and {bins} executable links. "
          f"{skipped} optional packages absent.")
