import io
import json
import os
import unittest
from contextlib import redirect_stdout, redirect_stderr
from unittest import mock

from zabbix import provision


class FakeClient:
    """host/item/trigger 존재 여부를 상태로 들고 있는 가짜 Zabbix API."""

    def __init__(self, existing_hosts=()):
        self.hosts = {h: {"hostid": str(i), "interfaces": [{"interfaceid": "i%d" % i}]}
                      for i, h in enumerate(existing_hosts, 1)}
        self.created = []
        self.items, self.triggers = set(), set()

    def q(self, method, params):
        if method == "hostgroup.get":
            return []
        if method == "hostgroup.create":
            return {"groupids": ["7"]}
        if method == "template.get":
            return []
        if method == "host.get":
            h = params["filter"]["host"][0]
            return [self.hosts[h]] if h in self.hosts else []
        if method == "item.get":
            return [1] if params["filter"]["key_"] in self.items else []
        if method == "trigger.get":
            return [1] if params["filter"]["description"] in self.triggers else []
        raise AssertionError(method)

    def call(self, payload):
        m = payload["method"]
        self.created.append(m)
        if m == "host.create":
            name = payload["params"]["host"]
            self.hosts[name] = {"hostid": str(len(self.hosts) + 1), "interfaces": [{"interfaceid": "x"}]}
        elif m == "item.create":
            self.items.add(payload["params"]["key_"])
        elif m == "trigger.create":
            self.triggers.add(payload["params"]["description"])


class ProvisionFlow(unittest.TestCase):
    def test_creates_hosts_items_triggers_then_is_idempotent(self):
        trig = provision.load_triggers()
        c = FakeClient()
        with redirect_stdout(io.StringIO()):
            provision.provision(c, trig)
            first = list(c.created)
            c.created.clear()
            provision.provision(c, trig)
        self.assertEqual(first.count("host.create"), 3)
        self.assertEqual(first.count("trigger.create"), len(trig))
        self.assertEqual(c.created, [])

    def test_client_call_raises_on_api_error(self):
        resp = io.BytesIO(json.dumps({"error": {"message": "boom"}}).encode())
        with mock.patch("urllib.request.urlopen", return_value=resp):
            with self.assertRaises(RuntimeError):
                provision.Client("http://x").call({"method": "host.get"})

    def test_client_sends_bearer_token_and_returns_result(self):
        seen = {}

        def fake(req, timeout=0):
            seen["auth"] = req.get_header("Authorization")
            return io.BytesIO(json.dumps({"result": [1]}).encode())

        with mock.patch("urllib.request.urlopen", fake):
            out = provision.Client("http://x", token="T").call({"method": "m"})
        self.assertEqual(out, [1])
        self.assertEqual(seen["auth"], "Bearer T")

    def test_main_dry_run_and_missing_credentials(self):
        with redirect_stdout(io.StringIO()) as o:
            self.assertEqual(provision.main(["--dry-run"]), 0)
        self.assertIn("trigger.create", o.getvalue())
        env = {k: v for k, v in os.environ.items() if not k.startswith("ZABBIX_")}
        with mock.patch.dict(os.environ, env, clear=True), redirect_stderr(io.StringIO()):
            self.assertEqual(provision.main([]), 2)

    def test_main_full_flow_with_fake_client(self):
        env = dict(os.environ, ZABBIX_USER="u", ZABBIX_PASSWORD="p")
        fake = FakeClient()
        fake.call = FakeClient.call.__get__(fake)
        with mock.patch.dict(os.environ, env), \
             mock.patch.object(provision, "Client") as C, redirect_stdout(io.StringIO()):
            inst = C.return_value
            inst.call.side_effect = lambda p: "TOKEN" if p["method"] == "user.login" else fake.call(p)
            inst.q.side_effect = fake.q
            self.assertEqual(provision.main([]), 0)
