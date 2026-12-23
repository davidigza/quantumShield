"""Offline local rehearsal. Run python3 research/local-perf/run.py [--smoke]."""
import json
import platform
import resource
import sqlite3
import statistics
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "target/local-perf"


def storage(n, count):
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.execute("CREATE TABLE fixture (id INTEGER PRIMARY KEY, payload BLOB)")
    payload = bytes(n)
    for i in range(count):
        start = time.perf_counter_ns()
        db.execute("INSERT OR REPLACE INTO fixture VALUES (1, ?)", (payload,))
        write = time.perf_counter_ns() - start
        start = time.perf_counter_ns()
        value, = db.execute("SELECT payload FROM fixture WHERE id=1").fetchone()
        read = time.perf_counter_ns() - start
        if value != payload:
            raise ValueError("storage roundtrip")
        print(write, read)
    db.close()


def worker(kind, n, count):
    cmd = ([sys.executable, __file__, "storage"] if kind == "sqlite"
           else [OUT / "probe"])
    start = time.perf_counter_ns()
    lines = subprocess.check_output([*cmd, str(n), str(count)], text=True).splitlines()
    elapsed = time.perf_counter_ns() - start
    rss = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
    if sys.platform == "linux":
        rss *= 1024
    print(json.dumps([elapsed, rss, [list(map(int, row.split())) for row in lines]]))


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    cmd = ["cargo", "build", "--release", "--lib", "--frozen", "--features",
           "synthetic", "--target-dir", str(OUT), "--message-format=json"]
    logs = subprocess.check_output(cmd, cwd=ROOT / "enterprise/records", text=True)
    dirs = sorted({Path(f).parent for row in logs.splitlines()
                   for f in json.loads(row).get("filenames", []) if f.endswith(".rlib")})
    lib, = [f for row in logs.splitlines() for f in json.loads(row).get("filenames", [])
            if Path(f).name.startswith("libquantumshield_records") and f.endswith(".rlib")]
    subprocess.run(["rustc", "--edition=2024", "-O", "-Dwarnings", "--extern",
                    "quantumshield_records=" + lib, *[f"-Ldependency={d}" for d in dirs],
                    HERE / "probe.rs", "-o", OUT / "probe"], check=True)


def report(smoke):
    if sys.platform not in ("darwin", "linux"):
        raise RuntimeError("Unknown RSS units")
    build()
    warm, samples = (1, 2) if smoke else (20, 200)
    count = warm + samples
    print(json.dumps(dict(system=platform.platform(), arch=platform.machine(),
                          python=platform.python_version(), sqlite=sqlite3.sqlite_version,
                          rustc=subprocess.check_output(["rustc", "-V"], text=True).strip(),
                          cargo=subprocess.check_output(["cargo", "-V"], text=True).strip(),
                          flags="--release --frozen --features synthetic, rustc -O",
                          warmup=warm, samples=samples, smoke=smoke)))
    for n in [64, 4096, 65536, 1048576]:
        for kind, names in [("records", "encrypt wrap core_encrypt decrypt unwrap core_decrypt"),
                            ("sqlite", "upsert select")]:
            raw = subprocess.check_output([sys.executable, __file__, "worker", kind,
                                           str(n), str(count)])
            elapsed, rss, rows = json.loads(raw)
            if len(rows) != count or not rss or any(len(row) != len(names.split()) for row in rows):
                raise ValueError("Incomplete samples or RSS")
            stats = {}
            for name, values in zip(names.split(), zip(*rows[warm:]), strict=True):
                median = statistics.median(values)
                stats[name] = dict(median_us=median / 1000,
                                   p95_us=sorted(values)[(95 * samples - 1) // 100] / 1000,
                                   ops_s=1e9 / statistics.mean(values))
                if name not in ("wrap", "unwrap"):
                    stats[name]["MiB_s"] = n * stats[name]["ops_s"] / 2**20
            print(json.dumps(dict(kind=kind, bytes=n, peak_rss_bytes=rss,
                                  process_ms=elapsed / 1e6, first_ns=dict(zip(names.split(), rows[0])),
                                  steady=stats)))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["storage"]:
        storage(int(args[1]), int(args[2]))
    elif args[:1] == ["worker"]:
        worker(args[1], int(args[2]), int(args[3]))
    elif args in ([], ["--smoke"]):
        report(bool(args))
    else:
        raise SystemExit(__doc__)
