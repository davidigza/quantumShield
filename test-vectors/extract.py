"""Reproduce the ML-KEM-768 subset of the pinned NIST ACVP samples."""
import argparse
from hashlib import sha256
from pathlib import Path
import json
from urllib.request import urlopen

REVISION = "c719d09ba78c58c8a2083f0967c23fafb2e088bc"
HASHES = {
    "encapDecap-expectedResults": "47709884b4d8b462f5fa7de8b5f88a06b9a774e223c55f32c004351c65fcf122",
    "encapDecap-prompt": "ace9bd00814c71c9b1043438533c28c81f57b880d795ff1ab0d0b5a5edc2f29d",
    "keyGen-expectedResults": "f88e02c023e01202529f4701fcfd81426ba6a074c0d2a64df044fbadf01e170f",
    "keyGen-prompt": "41fba17a98bd1f1964b0aadc5ea0c719a25c2a147a953a8671e55a5008363fec",
}


def load(mode, name, offline):
    key = f"{mode}-{name}"
    path = Path("target/acvp", key + ".json")
    if path.exists():
        data = path.read_bytes()
    elif offline:
        raise FileNotFoundError(path)
    else:
        url = f"https://raw.githubusercontent.com/usnistgov/ACVP-Server/{REVISION}/gen-val/json-files/ML-KEM-{mode}-FIPS203/{name}.json"
        with urlopen(url, timeout=30) as response:
            data = response.read()
    if sha256(data).hexdigest() != HASHES[key]:
        raise ValueError(key)
    return json.loads(data)["testGroups"]

fields = {"keyGen": "d z ek dk", "encapsulation": "ek m c k",
          "decapsulation": "dk c k", "encapsulationKeyCheck": "ek testPassed",
          "decapsulationKeyCheck": "dk testPassed"}


def render(offline):
    lines = []
    for mode in ("keyGen", "encapDecap"):
        expected = {(g["tgId"], t["tcId"]): t for g in load(mode, "expectedResults", offline) for t in g["tests"]}
        for group in load(mode, "prompt", offline):
            if group["parameterSet"] != "ML-KEM-768":
                continue
            op = group.get("function", mode)
            for test in group["tests"]:
                case = test | expected[group["tgId"], test["tcId"]]
                lines.append(" ".join([op, str(case["tcId"])] + [str(case[k]).lower() for k in fields[op].split()]))
    if len(lines) != 80:
        raise ValueError("Unexpected ACVP case count")
    return ("\n".join(lines) + "\n").encode()


def check_fixture(path, expected):
    if path.read_bytes() != expected:
        raise ValueError("Tracked ML-KEM-768 fixture differs from pinned ACVP inputs")
    print("Verified 80 ACVP cases", sha256(expected).hexdigest())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare without writing")
    parser.add_argument("--offline", action="store_true", help="Require cached JSON inputs")
    args = parser.parse_args()
    output = Path(__file__).with_name("ml-kem-768.txt")
    data = render(args.offline)
    if args.check:
        check_fixture(output, data)
    else:
        output.write_bytes(data)
