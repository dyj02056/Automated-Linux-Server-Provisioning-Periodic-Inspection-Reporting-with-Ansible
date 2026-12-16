import unittest

from inspector.inspect_server import (
    DEFAULTS, classify, parse_df, run_checks,
)

DF = """Filesystem 1024-blocks Used Available Capacity Mounted on
/dev/a 1000 410 590 41% /
/dev/b 1000 860 140 86% /data
/dev/c 1000 910 90 91% /var/log
"""
DFI = """Filesystem Inodes IUsed IFree IUse% Mounted on
/dev/a 1000 100 900 10% /
/dev/b 1000 100 900 10% /data
/dev/c 1000 950 50 95% /var/log
"""


def make_runner(svc="active", fail=0, err=0, df=DF, dfi=DFI, missing=()):
    def runner(cmd):
        if cmd[0] in missing:
            raise FileNotFoundError(cmd[0])
        if cmd[0] == "df":
            return 0, (dfi if "-i" in cmd else df)
        if cmd[0] == "systemctl":
            s = svc[cmd[-1]] if isinstance(svc, dict) else svc
            return (0 if s == "active" else 3), s + "\n"
        if cmd[0] == "grep":
            if "/var/log/secure" in cmd:
                return (0 if fail else 1), "%d\n" % fail
        if cmd[0] == "journalctl":
            return 0, "".join("err line %d\n" % i for i in range(err))
        return 127, ""
    return runner


def by_id(server):
    return {c["id"]: c for c in server["checks"]}


class ClassifyTest(unittest.TestCase):
    def test_boundaries(self):
        self.assertEqual(classify(79.9, 80, 90), "OK")
        self.assertEqual(classify(80, 80, 90), "WARN")
        self.assertEqual(classify(89.9, 80, 90), "WARN")
        self.assertEqual(classify(90, 80, 90), "CRIT")
        self.assertEqual(classify(0, 80, 90), "OK")


class DfTest(unittest.TestCase):
    def test_parse(self):
        rows = parse_df(DF)
        self.assertEqual(rows["/data"], 86)
        self.assertEqual(len(rows), 3)

    def test_parse_garbage_and_empty(self):
        self.assertEqual(parse_df(""), {})
        self.assertEqual(parse_df("garbage\nline x\n"), {})


class RunChecksTest(unittest.TestCase):
    def test_contract_and_status(self):
        s = run_checks("web01", "web", runner=make_runner())
        self.assertEqual(set(s), {"host", "role", "status", "checks"})
        ids = by_id(s)
        for i in ("DSK-001", "DSK-002", "DSK-003", "SVC-001", "SVC-004", "LOG-001", "LOG-002"):
            self.assertIn(i, ids)
        for c in s["checks"]:
            self.assertEqual(set(c), {"id", "category", "name", "status", "value", "threshold", "detail"})
        self.assertEqual(ids["DSK-002"]["status"], "WARN")
        self.assertEqual(ids["DSK-003"]["status"], "CRIT")
        self.assertEqual(s["status"], "CRIT")

    def test_inode_crit(self):
        s = run_checks("h", "web", runner=make_runner())
        inode = [c for c in s["checks"] if c["id"].startswith("DSK") and "inode" in c["name"]]
        self.assertTrue(any(c["status"] == "CRIT" for c in inode))

    def test_service_inactive_crit(self):
        s = run_checks("h", "web", runner=make_runner(svc={"sshd": "inactive", "chronyd": "active", "firewalld": "active", "crond": "active"}))
        self.assertEqual(by_id(s)["SVC-001"]["status"], "CRIT")
        self.assertEqual(by_id(s)["SVC-002"]["status"], "OK")

    def test_auth_fail_thresholds(self):
        for n, exp in ((9, "OK"), (10, "WARN"), (29, "WARN"), (30, "CRIT")):
            s = run_checks("h", "web", runner=make_runner(fail=n))
            self.assertEqual(by_id(s)["LOG-001"]["status"], exp, n)

    def test_err_count(self):
        s = run_checks("h", "web", runner=make_runner(err=25))
        self.assertEqual(by_id(s)["LOG-002"]["status"], "WARN")
        s = run_checks("h", "web", runner=make_runner(err=100000))
        self.assertEqual(by_id(s)["LOG-002"]["status"], "CRIT")
        s = run_checks("h", "web", runner=make_runner(err=0))
        self.assertEqual(by_id(s)["LOG-002"]["status"], "OK")

    def test_missing_tools_crit_no_crash(self):
        s = run_checks("h", "db", runner=make_runner(missing=("df", "systemctl", "grep", "journalctl")))
        self.assertEqual(s["status"], "CRIT")
        self.assertTrue(len(s["checks"]) >= 7)
        for c in s["checks"]:
            self.assertEqual(c["status"], "CRIT")
            self.assertTrue(c["detail"])

    def test_missing_log_file_crit(self):
        def r(cmd):
            if cmd[0] == "grep":
                return 2, ""
            return make_runner()(cmd)
        s = run_checks("h", "app", runner=r)
        self.assertEqual(by_id(s)["LOG-001"]["status"], "CRIT")
        self.assertIn("/var/log/secure", by_id(s)["LOG-001"]["detail"])

    def test_mount_missing_from_df_crit(self):
        s = run_checks("h", "app", runner=make_runner(df="Filesystem 1 2 3 4 5\n", dfi=""))
        self.assertEqual(by_id(s)["DSK-001"]["status"], "CRIT")

    def test_default_runner_missing_binary(self):
        from inspector.inspect_server import subprocess_runner
        rc, out = subprocess_runner(["definitely-not-a-binary-xyz"])
        self.assertEqual(rc, 127)

    def test_defaults_shape(self):
        self.assertEqual(DEFAULTS["disk"], (80, 90))


if __name__ == "__main__":
    unittest.main()
