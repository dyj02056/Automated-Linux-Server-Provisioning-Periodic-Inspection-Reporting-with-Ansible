import json
import tempfile
import unittest
from pathlib import Path

from inspector.render_html import main, render_report

SAMPLE = Path(__file__).resolve().parent.parent / "sample"


def load():
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(SAMPLE.glob("inspection-*.json"))]


class RenderTest(unittest.TestCase):
    def test_contains_hosts_and_status(self):
        html = render_report(load())
        for h in ("web01", "app01", "db01"):
            self.assertIn(h, html)
        for s in ("OK", "WARN", "CRIT"):
            self.assertIn(s, html)
        self.assertIn("<!DOCTYPE html>", html)
        self.assertIn('lang="ko"', html)

    def test_self_contained(self):
        html = render_report(load())
        self.assertNotIn("http://", html)
        self.assertNotIn("https://", html)
        self.assertNotIn("<link", html)
        self.assertNotIn("src=", html)

    def test_gauge_and_trend(self):
        html = render_report(load())
        self.assertIn("gauge", html)
        self.assertIn("추이", html)
        self.assertIn("91%", html)

    def test_empty(self):
        html = render_report([])
        self.assertIn("<html", html)
        self.assertIn("데이터 없음", html)

    def test_escapes(self):
        d = load()
        d[-1]["servers"][0]["host"] = "<script>x</script>"
        self.assertNotIn("<script>x</script>", render_report(d))

    def test_cli(self):
        with tempfile.TemporaryDirectory() as t:
            out = Path(t) / "r.html"
            self.assertEqual(main(["--in", str(SAMPLE), "--out", str(out)]), 0)
            self.assertIn("web01", out.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
