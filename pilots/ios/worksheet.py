"""Prepare a private worksheet or compare only its input fingerprint."""
import argparse
from hashlib import sha256
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parent
SOURCES = ("App.swift", "Keychain.swift", "Pilot.swift")
INPUTS = tuple("Sources/" + name for name in SOURCES) + (
    "Info.plist",
    "FacePilot.xcodeproj/project.pbxproj",
    "FacePilot.xcodeproj/xcshareddata/xcschemes/FacePilot.xcscheme",
)


def header(root):
    if {p.name for p in (root / "Sources").iterdir()} != set(SOURCES):
        raise ValueError("Review FacePilot source membership before recording a run")
    lines = ["# FacePilot · private physical test", "", "## Selected input SHA-256", ""]
    for name in INPUTS:
        path = root
        for part in Path(name).parts:
            path = path / part
            if path.is_symlink():
                raise ValueError("Unexpected link in pilot inputs")
        if not path.is_file() or path.stat().st_nlink != 1:
            raise ValueError("Expected a single regular input file")
        lines.append(f"* {name} `{sha256(path.read_bytes()).hexdigest()}`")
    return ("\n".join(lines) + "\n\n").encode()


def create(root, directory):
    content = header(root) + (root / "worksheet.md").read_bytes()
    directory.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=directory, prefix="FacePilot-", suffix=".md",
                                     delete=False) as report:
        report.write(content)
    return Path(report.name)


def check(root, path):
    expected = header(root)
    if path.is_symlink() or not path.is_file():
        raise ValueError("Expected a local worksheet file")
    with path.open("rb") as source:
        if source.read(len(expected)) != expected:
            raise ValueError("Input mismatch. Preserve this run and start a new worksheet.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", type=Path, metavar="WORKSHEET")
    args = parser.parse_args()
    if args.check is None:
        print(create(ROOT, ROOT.parents[1] / "target/face").relative_to(ROOT.parents[1]))
    else:
        check(ROOT, args.check)
        print("Selected inputs match. Device, build and test outcomes remain unverified.")
