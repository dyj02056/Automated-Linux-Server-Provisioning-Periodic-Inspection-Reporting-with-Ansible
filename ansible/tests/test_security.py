import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class Hardening(unittest.TestCase):
    def test_ops_sudo_has_no_wildcard_and_forces_no_pager(self):
        s = (ROOT / "ansible/roles/accounts/defaults/main.yml").read_text(encoding="utf-8")
        line = [l for l in s.splitlines() if l.startswith("accounts_ops_sudo_commands")][0]
        self.assertNotIn("*", line)
        self.assertIn("--no-pager", line)

    def test_backup_archives_are_root_only(self):
        s = (ROOT / "ansible/roles/backup/templates/backup.sh.j2").read_text(encoding="utf-8")
        self.assertIn("umask 077", s)
        self.assertRegex(s, r"chmod 0600")
        t = (ROOT / "ansible/roles/backup/tasks/main.yml").read_text(encoding="utf-8")
        self.assertIn('"0700"', t)

    def test_time_drift_never_changes_host_clock(self):
        for f in ("inject.sh", "recover.sh"):
            s = (ROOT / "faults/07-time-drift" / f).read_text(encoding="utf-8")
            self.assertNotRegex(s, r"date\s+-s|hwclock|timedatectl set")

    def test_lab_ports_bound_to_loopback(self):
        s = (ROOT / "lab/docker-compose.yml").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r'^\s+- "(?!127\.0\.0\.1:)\d+:\d+"', s, re.M), [])
