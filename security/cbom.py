"""Generate or check a local, project-specific inventory of WASM crypto usage."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from check_npm import enforce
from inventory import cargo, graph, report
from sbom import WASM, emit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from audit_inventory import ARCHIVE, PIN, file_digest
from reproduce_sdk import OUTPUT, ROOT, WASM_MEMBER, verify

MODULES = {
    "sdk": WASM,
    "demo": "apps/web/generated/quantumshield_web_bg.wasm",
    "test": "target/acvp-web/quantumshield_acvp_bg.wasm",
}
KEM = {"encapsulate", "kemkey_new", "kemkey_publicKey", "kemkey_decapsulate",
       "encapsulation_ciphertext", "encapsulation_secret"}
EXPORTS = {"sdk": KEM, "demo": KEM | {"encrypt", "__wbg_recipient_free", "recipient_new", "recipient_publicKey",
                                      "recipient_decrypt"}, "test": {"run_vectors"}}
DEST = ROOT / "target/crypto-inventory.json"


def exports(data):
    # Compile only. Never instantiate WASM or import SDK code.
    js = """
    const bytes = require('node:fs').readFileSync(0);
    const entries = WebAssembly.Module.exports(new WebAssembly.Module(bytes));
    process.stdout.write(JSON.stringify(entries.map(x => x.name)));
    """
    names = json.loads(subprocess.check_output(["node", "-e", js], input=data))
    support = {"memory", "__abort_handler", "__instance_terminated", "__externref_table_alloc",
               "__externref_table_dealloc", "__wbindgen_exn_store", "__wbindgen_externrefs",
               "__wbindgen_malloc", "__wbindgen_free", "__wbindgen_start",
               "__wbg_encapsulation_free", "__wbg_kemkey_free"}
    return set(names) - support


def algorithms(scope, names, providers):
    enforce(names == EXPORTS[scope], f"Review {scope} WASM exports")
    expected = {"ml-kem", "aes-gcm"} if scope == "demo" else {"ml-kem"}
    selected = [(name, version) for name, version in providers if name in {"ml-kem", "aes-gcm"}]
    enforce(len(selected) == len(expected) and {n for n, _ in selected} == expected,
            f"Review {scope} provider graph")
    versions = dict(selected)
    purpose = {"sdk": "shared-secret establishment", "demo": "QS01 and raw key establishment",
               "test": "ACVP fixture checks"}[scope]
    kem = {"algorithm": "ML-KEM", "parameterSet": "ML-KEM-768", "purpose": purpose,
           "provider": {"crate": "ml-kem", "version": versions["ml-kem"]},
           "publicKeyBytes": 1184, "ciphertextBytes": 1088, "sharedSecretBytes": 32}
    if scope == "test":
        kem["expandedDecapsulationKeyBytes"] = 2400
    else:
        kem["keyGenerationSeedBytes"] = 64
    result = [kem]
    if scope == "demo":
        result.append({"algorithm": "AES-GCM", "parameterSet": "AES-256-GCM",
                       "purpose": "QS01 message encryption and authentication",
                       "provider": {"crate": "aes-gcm", "version": versions["aes-gcm"]},
                       "keyBytes": 32, "nonceBytes": 12, "tagBytes": 16})
    return result


def generate(archive):
    enforce(Path.cwd() == ROOT, "Run from the repository root")
    file_digest(ROOT, OUTPUT.relative_to(ROOT).as_posix())
    manifest = json.loads(OUTPUT.read_bytes())
    enforce(file_digest(ROOT, archive) == PIN, "Unexpected SDK archive")
    verify(manifest, ROOT / archive, ROOT)
    data = report()
    emit(data, Path("target"), check=True)
    test = cargo("tree", "-p", "quantumshield-acvp", "--target", "wasm32-unknown-unknown",
                 "--edges", "normal,no-proc-macro", "--prefix", "none", "--no-dedupe",
                 "--format", "{p}")
    graphs = {"sdk": graph("normal,no-proc-macro"), "demo": graph("normal,no-proc-macro", demo=True),
              "test": {(line.split()[0], line.split()[1].removeprefix("v")) for line in test.splitlines()}}
    locked = {(p["name"], p["version"]) for p in data["cargo"]}
    artifacts = {}
    for scope, name in MODULES.items():
        enforce(graphs[scope] <= locked, f"Unverified {scope} dependency")
        digest = file_digest(ROOT, name)
        module = (ROOT / name).read_bytes()
        enforce(sha256(module).hexdigest() == digest, "Module changed during inventory")
        if scope == "sdk":
            enforce(digest == manifest["first"]["files"][WASM_MEMBER] == data["sha256"][WASM],
                    "SDK differs from archive or SBOM")
        artifacts[scope] = {"module": name, "sha256": digest,
                            "algorithms": algorithms(scope, exports(module), graphs[scope])}
    enforce(len({row["sha256"] for row in artifacts.values()}) == 3, "Duplicate module")
    return {"schema": 1, "sdkVersion": data["sdk"], "sdkArchiveSha256": PIN,
            "sdkBuildSbomSha256": file_digest(ROOT, "target/wasm-build.cdx.json"),
            "cargoLockSha256": data["sha256"]["Cargo.lock"], "artifacts": artifacts}


def save(document, path, check):
    payload = (json.dumps(document, indent=2, sort_keys=True) + "\n").encode()
    if check:
        enforce(not path.is_symlink() and path.is_file() and path.read_bytes() == payload,
                "Missing or stale cryptographic inventory")
    else:
        with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
            staged = Path(tmp) / path.name
            staged.write_bytes(payload)
            staged.replace(path)
    return sha256(payload).hexdigest()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--ci-archive", action="store_true")
    args = parser.parse_args()
    archive = ARCHIVE.replace("dist/", "target/candidate/") if args.ci_archive else ARCHIVE
    print(DEST.name, save(generate(archive), DEST, args.check))
