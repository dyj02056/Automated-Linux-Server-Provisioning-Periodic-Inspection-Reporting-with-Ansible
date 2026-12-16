import os
import unittest

try:
    import yaml
except ImportError:  # PyYAML 없으면 최소 검사로 대체
    yaml = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROLES = ["accounts", "ssh_hardening", "firewalld", "chrony",
         "lvm", "backup", "inspection", "zabbix_agent"]


def read(*p):
    with open(os.path.join(ROOT, *p), encoding="utf-8") as f:
        return f.read()


def load(*p):
    text = read(*p)
    if yaml:
        return yaml.safe_load(text)
    assert text.strip() and "\t" not in text
    return text


class RoleTests(unittest.TestCase):
    def test_every_role_has_parsable_tasks(self):
        for r in ROLES:
            data = load("roles", r, "tasks", "main.yml")
            self.assertTrue(data, r)
            if yaml:
                self.assertIsInstance(data, list, r)

    def test_roles_have_defaults_and_handlers_parse(self):
        for r in ROLES:
            for d in ("defaults", "handlers"):
                p = os.path.join(ROOT, "roles", r, d, "main.yml")
                if os.path.exists(p):
                    load("roles", r, d, "main.yml")
            self.assertTrue(os.path.exists(os.path.join(ROOT, "roles", r, "defaults", "main.yml")), r)

    def test_site_references_all_roles_and_groups(self):
        text = read("site.yml")
        for r in ROLES:
            self.assertIn(r, text)
        if yaml:
            plays = yaml.safe_load(text)
            self.assertTrue(plays)
        for g in ("web", "app", "db"):
            self.assertIn(g, text)

    def test_inventory(self):
        text = read("inventory", "lab.yml")
        for h, port in (("web01", "2201"), ("app01", "2202"), ("db01", "2203")):
            self.assertIn(h, text)
            self.assertIn(port, text)
        if yaml:
            inv = yaml.safe_load(text)
            groups = inv["all"]["children"]
            self.assertEqual(set(groups), {"web", "app", "db"})

    def test_sshd_template_hardened(self):
        t = read("roles", "ssh_hardening", "templates", "sshd_config.j2")
        self.assertIn("PermitRootLogin no", t)
        self.assertIn("PasswordAuthentication no", t)

    def test_ansible_cfg(self):
        self.assertIn("inventory", read("ansible.cfg"))


if __name__ == "__main__":
    unittest.main()
