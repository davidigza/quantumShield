"""Compare installed dependencies with verified local archives without extraction."""
import hashlib
import tarfile

from check_npm import enforce


def digest(path, algorithm):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, algorithm).digest()


def verify_files(root, archive, prefix, *, ignored=()):
    enforce(root.is_dir() and not root.is_symlink(), f"Unexpected package root {root}")
    actual = {}
    for entry in root.rglob("*"):
        enforce(not entry.is_symlink(), f"Unexpected link {entry}")
        if entry.is_dir():
            continue
        enforce(entry.is_file(), f"Unexpected entry {entry}")
        relative = entry.relative_to(root).as_posix()
        if relative not in ignored:
            actual[prefix + "/" + relative] = entry

    count = len(actual)
    with tarfile.open(archive, "r:gz") as package:
        for member in package:
            if member.isdir():
                continue
            entry = actual.pop(member.name, None)
            enforce(member.isfile() and entry is not None, f"Unexpected or missing file {member.name}")
            enforce(member.size == entry.stat().st_size, f"Size mismatch {entry}")
            with package.extractfile(member) as stream:
                expected = hashlib.file_digest(stream, "sha256").digest()
            enforce(digest(entry, "sha256") == expected, f"Content mismatch {entry}")
    enforce(not actual and count, f"Unexpected installed files or empty package {root}")
    return count
