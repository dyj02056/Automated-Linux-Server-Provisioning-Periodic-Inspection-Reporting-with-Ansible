"""Register hosts and triggers in Zabbix 7.0 via JSON-RPC (stdlib only).

Builder functions (*_payload, rpc, build_plan) are pure. Only `Client` and `main`
touch the network. Credentials come from the environment, never from files:

    ZABBIX_URL=http://localhost:8080/api_jsonrpc.php \
    ZABBIX_USER=Admin ZABBIX_PASSWORD=... python zabbix/provision.py
    python zabbix/provision.py --dry-run     # print the plan, no network
"""
import argparse
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
HOSTS = ["web01", "app01", "db01"]
GROUP_NAME = "Linux servers"
TEMPLATE_NAME = "Linux by Zabbix agent"


def rpc(method, params, req_id=1):
    return {"jsonrpc": "2.0", "method": method, "params": params, "id": req_id}


def login_payload(user, password):
    return rpc("user.login", {"username": user, "password": password}, 1)


def host_create_payload(host, group_id, template_ids, port="10050"):
    return rpc("host.create", {
        "host": host,
        "interfaces": [{"type": 1, "main": 1, "useip": 0, "ip": "", "dns": host, "port": port}],
        "groups": [{"groupid": group_id}],
        "templates": [{"templateid": t} for t in template_ids],
    })


def item_create_payload(trig, host_id, interface_id):
    it = trig["item"]
    return rpc("item.create", {
        "name": it["name"], "key_": it["key"], "hostid": host_id,
        "interfaceid": interface_id, "type": it["type"],
        "value_type": it["value_type"], "delay": it["delay"],
    })


def trigger_create_payload(trig):
    return rpc("trigger.create", {
        "description": trig["name"],
        "expression": trig["expression"],
        "priority": trig["severity"],
    })


def build_plan(triggers, group_id="<GROUP_ID>", template_ids=("<TEMPLATE_ID>",)):
    """Ordered list of creation payloads (ids that only the server knows stay symbolic)."""
    plan = [host_create_payload(h, group_id, list(template_ids)) for h in HOSTS]
    for t in triggers:
        plan.append(item_create_payload(t, "<HOSTID:%s>" % t["host"], "<IFACEID:%s>" % t["host"]))
        plan.append(trigger_create_payload(t))
    return plan


def load_triggers(path=None):
    with open(path or os.path.join(HERE, "triggers.json"), encoding="utf-8") as f:
        return json.load(f)


class Client:
    def __init__(self, url, token=None):
        self.url, self.token, self._id = url, token, 1

    def call(self, payload):
        headers = {"Content-Type": "application/json-rpc"}
        if self.token:
            headers["Authorization"] = "Bearer " + self.token
        req = urllib.request.Request(self.url, json.dumps(payload).encode(), headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            out = json.load(r)
        if "error" in out:
            raise RuntimeError("%s: %s" % (payload["method"], out["error"]))
        return out["result"]

    def q(self, method, params):
        self._id += 1
        return self.call(rpc(method, params, self._id))


def provision(c, triggers):
    group = c.q("hostgroup.get", {"filter": {"name": [GROUP_NAME]}})
    group_id = group[0]["groupid"] if group else c.q("hostgroup.create", {"name": GROUP_NAME})["groupids"][0]
    tpl = c.q("template.get", {"filter": {"host": [TEMPLATE_NAME]}})
    tpl_ids = [tpl[0]["templateid"]] if tpl else []
    host_ids = {}
    for h in HOSTS:
        found = c.q("host.get", {"filter": {"host": [h]}, "selectInterfaces": ["interfaceid"]})
        if not found:
            c.call(host_create_payload(h, group_id, tpl_ids))
            found = c.q("host.get", {"filter": {"host": [h]}, "selectInterfaces": ["interfaceid"]})
        host_ids[h] = (found[0]["hostid"], found[0]["interfaces"][0]["interfaceid"])
        print("host ok:", h)
    for t in triggers:
        hid, ifid = host_ids[t["host"]]
        if not c.q("item.get", {"hostids": hid, "filter": {"key_": t["item_key"]}}):
            c.call(item_create_payload(t, hid, ifid))
        if not c.q("trigger.get", {"hostids": hid, "filter": {"description": t["name"]}}):
            c.call(trigger_create_payload(t))
        print("trigger ok:", t["name"])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--url", default=os.environ.get("ZABBIX_URL", "http://localhost:8080/api_jsonrpc.php"))
    ap.add_argument("--triggers", default=None)
    ap.add_argument("--dry-run", action="store_true", help="print payloads, no network")
    a = ap.parse_args(argv)
    triggers = load_triggers(a.triggers)
    if a.dry_run:
        for p in build_plan(triggers):
            print(json.dumps(p, ensure_ascii=False))
        return 0
    user, pw = os.environ.get("ZABBIX_USER"), os.environ.get("ZABBIX_PASSWORD")
    if not user or not pw:
        print("set ZABBIX_USER and ZABBIX_PASSWORD in the environment", file=sys.stderr)
        return 2
    c = Client(a.url)
    c.token = c.call(login_payload(user, pw))
    provision(c, triggers)
    return 0


if __name__ == "__main__":
    sys.exit(main())
