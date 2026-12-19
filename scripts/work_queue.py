"""Validate project routing and show eligible work. Never start or mutate tasks."""
from pathlib import Path
import re
import tomllib

ROOT = Path(__file__).resolve().parents[1]
ROLES = {"qs_core", "qs_web", "qs_qa", "qs_standards", "qs_security", "qs_perf"}


def require(test, message):
    if not test:
        raise ValueError(message)


def profiles(directory):
    config = tomllib.loads((directory / "config.toml").read_text())["agents"]
    require(config.get("enabled") is True, "Delegation disabled")
    limit = config["max_concurrent_threads_per_session"]
    require(type(limit) is int and 1 <= limit <= 3, "Review specialist concurrency")
    seen = set()
    for path in (directory / "agents").glob("*.toml"):
        agent = tomllib.loads(path.read_text())
        require(set(agent) == {"name", "description", "developer_instructions"},
                f"Review custom fields in {path.name}")
        require(all(isinstance(x, str) and x.strip() for x in agent.values()), path.name)
        require(agent["name"] == path.stem, f"Agent name mismatch in {path.name}")
        seen.add(agent["name"])
    require(seen == ROLES, f"Unexpected or missing agents: {seen ^ ROLES}")


def queue(markdown):
    rows = {}
    lines = [line for line in markdown.splitlines() if line.startswith("|")]
    require(len(lines) > 2 and lines[0].startswith("| ID |"), "Missing queue")
    for line in lines[2:]:
        require(line.endswith("|"), f"Unterminated row: {line}")
        name, priority, state, role, deps, check = map(str.strip, line[1:-1].split("|"))
        require(re.fullmatch(r"[A-Z]+-[0-9]+", name) and name not in rows, f"Invalid or duplicate ID {name}")
        require(priority in {"P0", "P1", "P2", "P3"}, f"Invalid priority for {name}")
        require(role in ROLES | {"coordinator"}, f"Unknown role for {name}")
        require(state in {"DONE", "BLOCKED", "ACTIVE", "READY"} and check, f"Incomplete row {name}")
        needed = [] if deps == "-" else [s.strip() for s in deps.split(",")]
        rows[name] = (priority, state, role, needed, check)

    checked = set()

    def visit(name, path):
        require(name in rows, f"Unknown prerequisite {name}")
        require(name not in path, f"Cycle through {name}")
        if name in checked:
            return
        for dep in rows[name][3]:
            visit(dep, path | {name})
            if rows[name][1] in {"ACTIVE", "DONE"}:
                require(rows[dep][1] == "DONE", f"{name} requires {dep}")
        checked.add(name)

    for name in rows:
        visit(name, set())
    return [(name, *rows[name][:3], rows[name][4])
            for name in sorted(rows, key=lambda k: rows[k][0])
            if rows[name][1] in {"ACTIVE", "READY"}
            and all(rows[x][1] == "DONE" for x in rows[name][3])]


if __name__ == "__main__":
    profiles(ROOT / ".codex")
    candidates = queue((ROOT / "BACKLOG.md").read_text())
    print(f"{len(ROLES)} profiles validated. {len(candidates)} active or eligible items.")
    for row in candidates:
        print(" | ".join(row))
