import json
import os
import re
import unittest

from zabbix import provision

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SEV = {"WARN": 2, "CRIT": 4}


def catalog():
    with open(os.path.join(ROOT, "faults", "catalog.json"), encoding="utf-8") as f:
        return json.load(f)


def triggers():
    with open(os.path.join(ROOT, "zabbix", "triggers.json"), encoding="utf-8") as f:
        return json.load(f)


class TriggerCoverage(unittest.TestCase):
    def test_all_catalog_triggers_covered(self):
        by_name = {t["name"]: t for t in triggers()}
        self.assertEqual(len(triggers()), 10)
        for e in catalog():
            t = by_name.get(e["trigger"])
            self.assertIsNotNone(t, e["trigger"])
            self.assertEqual(t["item_key"], e["zabbix_item"])
            self.assertEqual(t["host"], e["target"])
            self.assertEqual(t["severity"], SEV[e["severity"]])

    def test_expression_zabbix7_syntax(self):
        for t in triggers():
            ex = t["expression"]
            ref = "/%s/%s" % (t["host"], t["item_key"])
            self.assertIn(ref, ex, t["name"])
            self.assertRegex(ex, r"(last|avg|sum|min|max|abs|first)\(")
            self.assertNotRegex(ex, r"\{[^}]*\}\.(last|avg)")  # no pre-6.0 syntax

    def test_example_from_spec(self):
        t = [x for x in triggers() if x["name"] == "Disk usage on /data > 90%"][0]
        self.assertEqual(t["expression"], "last(/web01/vfs.fs.size[/data,pused])>90")

    def test_items_defined(self):
        for t in triggers():
            self.assertEqual(t["item"]["key"], t["item_key"])
            self.assertIn("name", t["item"])


class PayloadBuilders(unittest.TestCase):
    def test_rpc_envelope_pure(self):
        a = provision.rpc("host.get", {"filter": {"host": ["web01"]}}, 3)
        self.assertEqual(a, {"jsonrpc": "2.0", "method": "host.get",
                             "params": {"filter": {"host": ["web01"]}}, "id": 3})

    def test_login(self):
        p = provision.login_payload("Admin", "pw")
        self.assertEqual(p["method"], "user.login")
        self.assertEqual(p["params"], {"username": "Admin", "password": "pw"})

    def test_host_create(self):
        p = provision.host_create_payload("web01", "2", ["10001"])
        self.assertEqual(p["method"], "host.create")
        prm = p["params"]
        self.assertEqual(prm["host"], "web01")
        self.assertEqual(prm["groups"], [{"groupid": "2"}])
        self.assertEqual(prm["templates"], [{"templateid": "10001"}])
        self.assertEqual(prm["interfaces"][0]["port"], "10050")
        self.assertEqual(prm["interfaces"][0]["dns"], "web01")

    def test_trigger_create(self):
        t = triggers()[0]
        p = provision.trigger_create_payload(t)
        self.assertEqual(p["method"], "trigger.create")
        self.assertEqual(p["params"]["description"], t["name"])
        self.assertEqual(p["params"]["expression"], t["expression"])
        self.assertEqual(p["params"]["priority"], t["severity"])

    def test_item_create(self):
        t = triggers()[0]
        p = provision.item_create_payload(t, "10500", "20")
        self.assertEqual(p["params"]["key_"], t["item_key"])
        self.assertEqual(p["params"]["hostid"], "10500")
        self.assertEqual(p["params"]["interfaceid"], "20")

    def test_no_mutation(self):
        t = triggers()[0]
        import copy
        before = copy.deepcopy(t)
        provision.trigger_create_payload(t)
        provision.item_create_payload(t, "1", "2")
        self.assertEqual(t, before)

    def test_plan_covers_hosts_and_triggers(self):
        plan = provision.build_plan(triggers())
        hosts = {p["params"]["host"] for p in plan if p["method"] == "host.create"}
        self.assertEqual(hosts, {"web01", "app01", "db01"})
        self.assertEqual(len([p for p in plan if p["method"] == "trigger.create"]), 10)


class Compose(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(ROOT, "zabbix", "docker-compose.yml"), encoding="utf-8") as f:
            self.text = f.read()

    def test_images_and_services(self):
        for needle in ("zabbix/zabbix-server-pgsql", "zabbix/zabbix-web-nginx-pgsql",
                       "postgres:16", "7.0"):
            self.assertIn(needle, self.text)

    def test_no_secrets(self):
        for m in re.finditer(r"PASSWORD[:=]\s*(\S+)", self.text):
            self.assertTrue(m.group(1).startswith("${") or m.group(1).startswith('"${'), m.group(0))

    def test_env_example(self):
        with open(os.path.join(ROOT, "zabbix", ".env.example"), encoding="utf-8") as f:
            self.assertIn("ZBX_DB_PASSWORD", f.read())

    def test_yaml_parses(self):
        try:
            import yaml
        except ImportError:
            self.skipTest("PyYAML not installed")
        d = yaml.safe_load(self.text)
        self.assertEqual(set(d["services"]), {"postgres", "zabbix-server", "zabbix-web"})


if __name__ == "__main__":
    unittest.main()
