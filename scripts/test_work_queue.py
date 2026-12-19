import unittest
from work_queue import ROOT, plan, profiles, queue


HEADER = """| ID | Priority | State | Role | Requires | Acceptance or unblock condition |
| --- | --- | --- | --- | --- | --- |
"""


class QueueTests(unittest.TestCase):
    def test_project(self):
        profiles(ROOT / ".codex")
        queue((ROOT / "BACKLOG.md").read_text())

    def test_priority_and_prerequisites(self):
        tasks = queue(HEADER + """
| TEST-01 | P3 | READY | qs_perf | - | Benchmark |
| TEST-02 | P0 | BLOCKED | coordinator | - | Needs approval |
| TEST-03 | P0 | READY | qs_qa | TEST-02 | Verify |
| TEST-04 | P1 | DONE | qs_core | - | Fix |
| TEST-05 | P1 | ACTIVE | qs_web | TEST-04 | Check |
| TEST-06 | P1 | READY | qs_security | - | Review |
""")
        self.assertEqual([x[0] for x in tasks], ["TEST-05", "TEST-06", "TEST-01"])

    def test_malformed(self):
        row = "| Q-01 | P1 | READY | qs_core | - | Check |\n"
        for bad in [row + row, row.replace(" - ", " Q-01 "), row.replace(" - ", " Q-02 "),
                    row.replace("qs_core", "unknown"), row.replace("Check", "")]:
            with self.assertRaises(ValueError):
                queue(HEADER + bad)

    def test_false_completion(self):
        with self.assertRaisesRegex(ValueError, "requires"):
            queue(HEADER + """
| TEST-01 | P1 | BLOCKED | qs_core | - | Needs access |
| TEST-02 | P1 | DONE | qs_qa | TEST-01 | Verify |
""")

    def test_incomplete_handoff(self):
        eligible, deferred = plan(HEADER + """
| TEST-01 | P2 | BLOCKED | coordinator | - | Needs access |
| TEST-02 | P1 | READY | qs_core | TEST-01 | Verify |
| TEST-03 | P1 | DONE | qs_qa | - | Check |
""")
        self.assertEqual(eligible, [])
        self.assertEqual([row[0] for row in deferred], ["TEST-02", "TEST-01"])
        self.assertEqual(deferred[0][-1], "Requires TEST-01")
        self.assertEqual(deferred[1][-1], "Needs access")

    def test_dropped_rows(self):
        row = "| Q-01 | P1 | READY | qs_core | - | Check |\n"
        second = row.replace("Q-01", "Q-02")
        self.assertEqual(len(queue(HEADER + row + "  " + second)), 2)
        for bad in (second[1:], second[:-2], second.replace("|", ""),
                    second.replace(" - ", " Q-01,Q-01 ")):
            with self.assertRaises(ValueError):
                queue(HEADER + row + bad)
        with self.assertRaisesRegex(ValueError, "separator"):
            queue(HEADER.splitlines()[0] + "\n" + row + second)


if __name__ == "__main__":
    unittest.main()
