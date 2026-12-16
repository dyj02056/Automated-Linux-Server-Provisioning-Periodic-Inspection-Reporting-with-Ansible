import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Readme(unittest.TestCase):
    def test_all_local_links_and_images_exist(self):
        text = (ROOT / "README.md").read_text(encoding="utf-8")
        targets = re.findall(r'\]\(([^)#\s]+)\)', text) + re.findall(r'src="([^"]+)"', text)
        local = [t for t in targets if not t.startswith("http")]
        self.assertGreater(len(local), 10)
        missing = [t for t in local if not (ROOT / t).exists()]
        self.assertEqual(missing, [])
