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


def plan(markdown):
    rows = {}
    lines = [line.strip() for line in markdown.splitlines()
             if "|" in line or re.match(r"^\s*[A-Z]+-[0-9]+\b", line)]
    require(len(lines) > 2 and lines[0].startswith("| ID |"), "Missing queue")
    require(re.fullmatch(r"\|(?:\s*-{3,}\s*\|){6}", lines[1]), "Invalid queue separator")
    for line in lines[2:]:
        require(line.startswith("|") and line.endswith("|") and line.count("|") == 7,
                f"Malformed queue row: {line}")
        name, priority, state, role, deps, check = map(str.strip, line[1:-1].split("|"))
        require(re.fullmatch(r"[A-Z]+-[0-9]+", name) and name not in rows, f"Invalid or duplicate ID {name}")
        require(priority in {"P0", "P1", "P2", "P3"}, f"Invalid priority for {name}")
        require(role in ROLES | {"coordinator"}, f"Unknown role for {name}")
        require(state in {"DONE", "BLOCKED", "ACTIVE", "READY"} and check, f"Incomplete row {name}")
        needed = [] if deps == "-" else [s.strip() for s in deps.split(",")]
        require(len(needed) == len(set(needed)), f"Repeated prerequisite for {name}")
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
    eligible, deferred = [], []
    for name in sorted(rows, key=lambda k: rows[k][0]):
        priority, state, role, deps, check = rows[name]
        if state == "DONE":
            continue
        pending = [dep for dep in deps if rows[dep][1] != "DONE"]
        row = (name, priority, state, role, check)
        if pending:
            deferred.append((*row, "Requires " + ", ".join(pending)))
        elif state == "BLOCKED":
            deferred.append(row)
        else:
            eligible.append(row)
    return eligible, deferred


def queue(markdown):
    return plan(markdown)[0]


if __name__ == "__main__":
    profiles(ROOT / ".codex")
    candidates, deferred = plan((ROOT / "BACKLOG.md").read_text())
    print(f"{len(ROLES)} profiles validated. {len(candidates)} active or eligible items.")
    for row in candidates:
        print(" | ".join(row))
    print(f"{len(deferred)} blocked or waiting for prerequisites.")
    for row in deferred:
        print(" | ".join(row))
