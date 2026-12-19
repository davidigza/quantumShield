"""Measure five fresh processes per runtime, serially, from the project root."""
from hashlib import sha256
import json
import math
from pathlib import Path
import platform
import re
from statistics import median
import subprocess

OPERATIONS = ("keygen", "parse+encap", "decap")


def run(*args):
    return subprocess.check_output(args, text=True, timeout=180).strip()


def parse(output, node=False):
    lines = output.splitlines()
    values = {}
    if node:
        size, initialization, *lines = lines
        if not re.fullmatch(r"bytes [1-9]\d* gzip [1-9]\d*", size):
            raise ValueError("Missing module sizes")
        values["wasmBytes"], values["gzipBytes"] = map(int, size.split()[1::2])
        if not initialization.startswith("initialize ms "):
            raise ValueError("Missing initialization")
        duration = float(initialization.removeprefix("initialize ms "))
        if not math.isfinite(duration) or duration < 0:
            raise ValueError("Invalid initialization")
        values["initializeMs"] = duration
    for operation, line in zip(OPERATIONS, lines, strict=True):
        match = re.fullmatch(re.escape(operation) + r" ns p50([ =])(\d+) p95\1(\d+)", line)
        if not match:
            raise ValueError(f"Unexpected result for {operation}")
        p50, p95 = int(match[2]), int(match[3])
        if p50 > p95:
            raise ValueError("Inverted quantiles")
        values[operation + ".p50Ns"] = p50
        values[operation + ".p95Ns"] = p95
    return values


def summarize(rows):
    if len(rows) != 5 or any(row.keys() != rows[0].keys() for row in rows):
        raise ValueError("Incomplete series")
    result = {}
    for key in rows[0]:
        sample = [row[key] for row in rows]
        result[key] = {"min": min(sample), "median": median(sample), "max": max(sample)}
    return result


def main():
    build = run("cargo", "build", "--release", "--offline", "--locked", "--example", "measure",
                "-p", "quantumshield-core", "--message-format=json")
    executable, = [item["executable"] for item in map(json.loads, build.splitlines())
                   if item.get("executable") and item["target"]["name"] == "measure"]
    files = {"native": Path(executable), "wasm": Path("packages/sdk/dist/wasm/quantumshield_web_bg.wasm"),
             "sdk": Path("packages/sdk/dist/index.js"), "glue": Path("packages/sdk/dist/wasm/quantumshield_web.js"),
             "nodeDriver": Path("benchmarks/node.mjs"), "lock": Path("Cargo.lock")}

    def hashes():
        return {key: sha256(path.read_bytes()).hexdigest() for key, path in files.items()}

    info = {"host": json.loads(run("node", "-e",
            "const os=require('node:os');console.log(JSON.stringify({cpu:os.cpus()[0].model,ram:os.totalmem()}))")),
            "platform": platform.platform(), "tools": {name: run(name, "--version")
            for name in ("cargo", "rustc", "node")}, "sha256": hashes(),
            "warmupsPerOperation": 50, "samplesPerOperation": 500}
    native, node = [], []
    for _ in range(5):
        native.append(parse(run(executable)))
        node.append(parse(run("node", "benchmarks/node.mjs"), node=True))
    if hashes() != info["sha256"] or any(row["wasmBytes"] != files["wasm"].stat().st_size for row in node):
        raise ValueError("Measurement inputs changed")
    for name, rows in (("native", native), ("node", node)):
        info[name] = {"runs": rows, "summary": summarize(rows)}
    print(json.dumps(info, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
