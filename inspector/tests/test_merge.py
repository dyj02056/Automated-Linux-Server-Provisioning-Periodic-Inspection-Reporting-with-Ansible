import unittest
from inspector.render_html import merge_runs


class MergeRuns(unittest.TestCase):
    def test_per_host_files_become_one_run(self):
        a = {"run_id": "insp-2026-12-16", "generated_at": "t", "servers": [{"host": "web01"}]}
        b = {"run_id": "insp-2026-12-16", "generated_at": "t", "servers": [{"host": "db01"}]}
        c = {"run_id": "insp-2026-12-09", "generated_at": "t", "servers": [{"host": "web01"}]}
        runs = merge_runs([a, b, c])
        self.assertEqual([r["run_id"] for r in runs], ["insp-2026-12-09", "insp-2026-12-16"])
        self.assertEqual({s["host"] for s in runs[1]["servers"]}, {"web01", "db01"})

    def test_duplicate_host_last_wins(self):
        a = {"run_id": "r", "generated_at": "t", "servers": [{"host": "web01", "status": "OK"}]}
        b = {"run_id": "r", "generated_at": "t", "servers": [{"host": "web01", "status": "CRIT"}]}
        self.assertEqual(merge_runs([a, b])[0]["servers"][0]["status"], "CRIT")

    def test_empty(self):
        self.assertEqual(merge_runs([]), [])
