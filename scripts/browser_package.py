"""Build a private, installable browser candidate from checked local outputs."""
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from reproduce_sdk import RC3_FILES, ROOT

os.chdir(ROOT)
target = ROOT / "target"
target.mkdir(exist_ok=True)
work = Path(tempfile.mkdtemp(prefix="browser-package-", dir=target))
package = work / "package"
dist = package / "dist"
dist.mkdir(parents=True)
source = ROOT / "packages/browser"
trial = ROOT / "experiments/managed-read"
sdk = ROOT / "packages/sdk"
env = dict(os.environ, npm_config_cache=str(target / "npm-cache"), npm_config_offline="true")


def run(*args, cwd=ROOT):
    return subprocess.check_output(args, cwd=cwd, env=env, text=True)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def notices():
    entries = {}
    for directory, name in [(ROOT, "quantumshield-web"), (trial, "qs-managed-read-trial")]:
        tree = run("cargo", "tree", "--frozen", "--target", "wasm32-unknown-unknown",
                   "-p", name, "-e", "normal", "--prefix", "none", cwd=directory)
        metadata = json.loads(run("cargo", "metadata", "--format-version", "1",
                                  "--frozen", "--filter-platform", "wasm32-unknown-unknown", cwd=directory))
        names = {" ".join(line.split()[:2]) for line in tree.splitlines()}
        for crate in metadata["packages"]:
            key = crate["name"] + " v" + crate["version"]
            if not crate["source"] or key not in names:
                continue
            folder = Path(crate["manifest_path"]).parent
            files = sorted(f for f in folder.iterdir() if f.is_file() and
                           f.name.upper().startswith(("LICENSE", "COPYING", "NOTICE")))
            check(files, f"No notices found for {key}")
            entries[key] = [key + "  " + crate["license"]] + [f.read_text() for f in files]
    check(any(k.startswith("ml-kem ") for k in entries), "ML-KEM missing")
    return "\n\n".join(text for k in sorted(entries) for text in entries[k])


for member, pin in RC3_FILES.items():
    check(digest((sdk / member.removeprefix("package/")).read_bytes()) == pin, member)
for name in ["README.md", "package.json"]:
    shutil.copyfile(source / name, package / name)
shutil.copyfile(ROOT / "LICENSE", package / "LICENSE")
(package / "THIRD_PARTY.txt").write_text(notices())
meta = json.loads((package / "package.json").read_text())
check(meta["private"] is True and meta["name"] == "@quantumshield/browser" and
      not set(meta).difference({"name","version","private","description","license","type",
                                "types","exports","files","keywords"}), "Unexpected manifest")
for name in ["index.ts", "verify.ts", "managed.ts"]:
    shutil.copyfile(source / name, work / name)
for name, path in [("kem", sdk / "dist/index"), ("client", trial / "dist/client"),
                   ("records", trial / "dist/records")]:
    for ext in [".js", ".d.ts"]:
        code = Path(str(path) + ext).read_text().replace("../target/web/policy.js", "./policy.js")
        code = code.replace("./wasm/quantumshield_web.js", "./quantumshield_web.js")
        ((work if ext == ".d.ts" else dist) / (name+ext)).write_text(code)
        if ext == ".d.ts":
            (dist / (name+ext)).write_text(code)
for label, folder, stem, pin in [
    ("kem", sdk / "dist/wasm", "quantumshield_web", RC3_FILES["package/dist/wasm/quantumshield_web_bg.wasm"]),
    ("policy", trial / "target/web", "policy", "4e01bc32a0e468a191b1f2a20401e91dd7f1fe931f3bd2feb19dc470ae030a3e")
]:
    wasm = (folder / (stem + "_bg.wasm")).read_bytes()
    check(digest(wasm) == pin, f"Unexpected WASM for {label}")
    glue = (folder / (stem + ".js")).read_text()
    default = f"module_or_path = new URL('{stem}_bg.wasm', import.meta.url);"
    check(glue.count(default) == 1, "Review generated glue")
    (dist / (stem + ".js")).write_text(glue.replace(default, "throw Error('Missing embedded WASM');"))
    data = json.dumps(dict(base64=base64.b64encode(wasm).decode(),digest=pin))
    var = "embedded" + label.title()
    (dist / f"embedded-{label}.js").write_text(f"export const {var} = Object.freeze({data});\n")
    (work / f"embedded-{label}.d.ts").write_text(f"export const {var}: {{base64:string,digest:string}};\n")
run(ROOT / "node_modules/.bin/tsc", "--ignoreConfig", "--strict", "--declaration", "--target", "ES2022",
    "--module", "ESNext", "--moduleResolution", "bundler", "--outDir", dist,
    "index.ts", "managed.ts", cwd=work)
packed, = json.loads(run("npm","pack",package,"--ignore-scripts","--offline","--json",cwd=work))
expected = {"package.json","LICENSE","README.md","THIRD_PARTY.txt"} | {
    "dist/" + name + ext for name in ["index","managed","verify","kem","client","records"]
    for ext in [".js",".d.ts"]} | {
    "dist/" + name + ".js" for name in ["embedded-kem","embedded-policy","policy","quantumshield_web"]}
check({f["path"] for f in packed["files"]} == expected, "Review archive contents")
for file in expected:
    payload = (package / file).read_bytes()
    check(not any(item in payload for item in [b"/Users/",b"/home/",b"BEGIN PRIVATE KEY"]),file)
archive = work / packed["filename"]
check(archive.name == "quantumshield-browser-" + meta["version"] + ".tgz", "Archive name")
out = ROOT / "dist"
out.mkdir(exist_ok=True)
dest = out / archive.name
check(not out.is_symlink() and not dest.is_symlink(), "Unsafe output")
data = archive.read_bytes()
if dest.exists():
    check(dest.read_bytes() == data, "Preserve different candidate and select another version")
else:
    with dest.open("xb") as file:
        file.write(data)
print(dest, len(data), digest(data))
