import json
import os
import re
import unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
HEADERS = ["## 1. 탐지", "## 2. 원인 분석", "## 3. 조치", "## 4. 재발 방지"]


def catalog():
    with open(os.path.join(ROOT, "faults", "catalog.json"), encoding="utf-8") as f:
        return json.load(f)


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def sections(text):
    parts = re.split(r"^## ", text, flags=re.M)[1:]
    return {"## " + p.split("\n", 1)[0].strip(): p.split("\n", 1)[1] for p in parts}


class RunbookTests(unittest.TestCase):
    def test_template_exists_with_headers(self):
        t = read("runbooks/TEMPLATE.md")
        for h in HEADERS:
            self.assertIn(h, t)

    def test_catalog_paths_exist(self):
        for e in catalog():
            self.assertTrue(os.path.isfile(os.path.join(ROOT, e["runbook"])), e["runbook"])

    def test_exactly_ten_rca_files(self):
        files = sorted(f for f in os.listdir(os.path.join(ROOT, "runbooks")) if f.startswith("RCA-"))
        self.assertEqual(files, sorted(os.path.basename(e["runbook"]) for e in catalog()))

    def test_headers_in_order_and_exact(self):
        for e in catalog():
            text = read(e["runbook"])
            found = [l.strip() for l in text.splitlines() if l.startswith("## ")]
            self.assertEqual(found, HEADERS, e["runbook"])

    def test_sections_non_empty(self):
        for e in catalog():
            for h, body in sections(read(e["runbook"])).items():
                self.assertGreater(len(body.strip()), 80, "%s %s" % (e["runbook"], h))

    def test_header_block(self):
        for e in catalog():
            text = read(e["runbook"])
            head = text.split("## 1. 탐지")[0]
            self.assertTrue(head.startswith("# RCA-%s" % e["id"]), e["runbook"])
            for needle in ("대상", "심각도", "트리거", e["target"], e["severity"], e["trigger"],
                           e["zabbix_item"], "MTTD", "MTTR", "%d분" % e["mttd_min"], "%d분" % e["mttr_min"]):
                self.assertIn(needle, head, "%s missing %s" % (e["runbook"], needle))

    def test_concrete_content(self):
        for e in catalog():
            text = read(e["runbook"])
            self.assertIn("```", text)
            self.assertIn(e["inject"], text)
            self.assertIn(e["recover"], text)
            self.assertIn("ansible/roles/", text)
            self.assertIn("롤백", text)
            self.assertIn("예상 출력", text)
            self.assertIn("| 시각 |", text)  # timeline table
            s = sections(text)
            self.assertIn(e["zabbix_item"], s["## 1. 탐지"])


if __name__ == "__main__":
    unittest.main()
