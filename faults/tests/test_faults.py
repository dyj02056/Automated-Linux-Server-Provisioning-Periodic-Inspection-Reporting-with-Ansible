import json
import os
import shutil
import subprocess
import unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CATALOG = os.path.join(ROOT, "faults", "catalog.json")
BASH = shutil.which("bash")
SLUGS = ["disk-full", "inode-exhaustion", "memory-leak", "service-down", "cpu-runaway",
         "firewall-block", "time-drift", "log-flood", "ssh-bruteforce", "backup-failure"]


def load():
    with open(CATALOG, encoding="utf-8") as f:
        return json.load(f)


def scripts():
    out = []
    for e in load():
        out.append(e["inject"])
        out.append(e["recover"])
    return out


class CatalogTests(unittest.TestCase):
    def test_ten_entries_with_contract_slugs(self):
        cat = load()
        self.assertEqual([e["slug"] for e in cat], SLUGS)
        self.assertEqual([e["id"] for e in cat], ["%02d" % i for i in range(1, 11)])

    def test_schema(self):
        keys = {"id", "slug", "title", "severity", "target", "trigger", "zabbix_item", "detect",
                "analyze", "fix", "prevent", "mttd_min", "mttr_min", "inject", "recover", "runbook"}
        for e in load():
            self.assertEqual(set(e), keys)
            self.assertIn(e["severity"], ("WARN", "CRIT"))
            self.assertEqual(e["inject"], "faults/%s-%s/inject.sh" % (e["id"], e["slug"]))
            self.assertEqual(e["recover"], "faults/%s-%s/recover.sh" % (e["id"], e["slug"]))
            self.assertEqual(e["runbook"], "runbooks/RCA-%s-%s.md" % (e["id"], e["slug"]))

    def test_paths_exist(self):
        for e in load():
            for k in ("inject", "recover"):
                self.assertTrue(os.path.isfile(os.path.join(ROOT, e[k])), e[k])

    def test_lib_exists(self):
        self.assertTrue(os.path.isfile(os.path.join(ROOT, "faults", "lib.sh")))


class StaticScriptTests(unittest.TestCase):
    def test_twenty_scripts(self):
        self.assertEqual(len(scripts()), 20)

    def test_header_and_flags(self):
        for p in scripts():
            with open(os.path.join(ROOT, p), encoding="utf-8", newline="") as f:
                text = f.read()
            self.assertTrue(text.startswith("#!/usr/bin/env bash\n"), p)
            self.assertNotIn("\r", text, p)
            self.assertIn("set -euo pipefail", text, p)
            self.assertIn("lib.sh", text, p)
            self.assertIn("fault_init", text, p)

    def test_inject_arms_timeout(self):
        for e in load():
            with open(os.path.join(ROOT, e["inject"]), encoding="utf-8") as f:
                self.assertIn("fault_arm_timeout", f.read(), e["inject"])

    def test_lib_supports_dry_run_and_guard(self):
        with open(os.path.join(ROOT, "faults", "lib.sh"), encoding="utf-8") as f:
            text = f.read()
        for needle in ("--dry-run", "DRY_RUN", "FAULT_LAB", "fault_guard_path", "fault_arm_timeout"):
            self.assertIn(needle, text)


@unittest.skipUnless(BASH, "bash not available")
class BashTests(unittest.TestCase):
    def run_script(self, p, *args, env=None):
        e = dict(os.environ)
        e.pop("FAULT_LAB", None)
        e.update(env or {})
        return subprocess.run([BASH, os.path.join(ROOT, p), *args], capture_output=True,
                              text=True, cwd=ROOT, env=e, timeout=60)

    def test_bash_n(self):
        for p in scripts() + ["faults/lib.sh"]:
            r = subprocess.run([BASH, "-n", os.path.join(ROOT, p)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, p + r.stderr)

    def test_dry_run_exits_zero_and_prints_actions(self):
        for p in scripts():
            r = self.run_script(p, "--dry-run")
            self.assertEqual(r.returncode, 0, "%s: %s" % (p, r.stderr))
            self.assertIn("DRY-RUN", r.stdout, p)

    def test_dry_run_no_side_effects(self):
        before = set(os.listdir(ROOT))
        for p in scripts():
            self.run_script(p, "--dry-run")
        self.assertEqual(before, set(os.listdir(ROOT)))

    def test_refuses_without_lab_flag(self):
        for e in load():
            r = self.run_script(e["inject"])
            self.assertNotEqual(r.returncode, 0, e["inject"])
            self.assertIn("FAULT_LAB", r.stderr)

    def test_guard_rejects_bad_path(self):
        r = subprocess.run([BASH, "-c", 'source faults/lib.sh; fault_guard_path /etc/passwd'],
                           capture_output=True, text=True, cwd=ROOT)
        self.assertNotEqual(r.returncode, 0)
        r = subprocess.run([BASH, "-c", 'source faults/lib.sh; fault_guard_path /data/../etc'],
                           capture_output=True, text=True, cwd=ROOT)
        self.assertNotEqual(r.returncode, 0)
        r = subprocess.run([BASH, "-c", 'source faults/lib.sh; fault_guard_path /data/x'],
                           capture_output=True, text=True, cwd=ROOT)
        self.assertEqual(r.returncode, 0, r.stderr)


if __name__ == "__main__":
    unittest.main()
