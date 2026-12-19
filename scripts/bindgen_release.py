"""Check an upstream wasm-bindgen archive without extracting its file tree."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import tarfile

from bindgen_evidence import locked_version, validate_helpers

VERSION = "0.2.130"
# Each release supplies the compressed archive hash and a reviewed CLI member hash.
PINS = {
    "aarch64-apple-darwin": (
        "b90ddb9357f584b1af897d58ad77e4cce2b48fc17e2a967bc249a87f72809444",
        "8d56b577cb7f45f067a7c072a4c4f08ce894dd0e2d8f6a558dc1f7f0e7d875d2"),
    "x86_64-unknown-linux-musl": (
        "9687f3bb551b9f66f37ed32a40d7913a00f7962db653054e56857bc306c3227f",
        "ca4df773020dae87d92b9eadb2b85412bea7a9cf6318ab9999dd119fd9f46931"),
}


def checked_binary(archive, target):
    expected_archive, expected_cli = PINS[target]
    payload = archive.read_bytes()
    if sha256(payload).hexdigest() != expected_archive:
        raise ValueError("Unexpected wasm-bindgen release archive")
    path = f"wasm-bindgen-{VERSION}-{target}/wasm-bindgen"
    with tarfile.open(fileobj=BytesIO(payload), mode="r:gz") as source:
        entries = [item for item in source if item.name == path]
        if len(entries) != 1 or not entries[0].isfile():
            raise ValueError("Expected one regular wasm-bindgen executable")
        cli = source.extractfile(entries[0]).read()
    if sha256(cli).hexdigest() != expected_cli:
        raise ValueError("Unexpected wasm-bindgen executable")
    return cli


def check_observation(report, root, target):
    validate_helpers(report, root)
    if report["wasmBindgen"][0] != {"version": VERSION, "sha256": PINS[target][1]}:
        raise ValueError("Observed wasm-bindgen differs from reviewed release")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", choices=PINS)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--stage", type=Path, help="Create a new private helper directory")
    parser.add_argument("--report", type=Path, help="Compare the observed pair with this release")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    if locked_version(root) != VERSION:
        raise ValueError("Review updated wasm-bindgen release")
    cli = checked_binary(args.archive, args.target)
    if args.report:
        check_observation(json.loads(args.report.read_bytes()), root, args.target)
        print("Both observed helpers match the reviewed release")
    if args.stage:
        args.stage.mkdir(mode=0o700)
        dest = args.stage / "wasm-bindgen"
        with dest.open("xb") as output:
            output.write(cli)
        dest.chmod(0o700)
    print(VERSION, args.target, "CLI SHA-256", sha256(cli).hexdigest())


if __name__ == "__main__":
    main()
