import os
import unittest
from pathlib import Path

try:
    import yaml
except ImportError:
    yaml = None

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOSTS = {"web01": "2201", "app01": "2202", "db01": "2203"}


def read(*p):
    with open(os.path.join(LAB, *p), encoding="utf-8") as f:
        return f.read()


class LabTests(unittest.TestCase):
    def test_compose(self):
        text = read("docker-compose.yml")
        for h, port in HOSTS.items():
            self.assertIn(h, text)
            self.assertIn(f"{port}:22", text)
        self.assertIn("privileged: true", text)
        self.assertIn("/sys/fs/cgroup", text)
        if yaml:
            svcs = yaml.safe_load(text)["services"]
            self.assertEqual(set(svcs), set(HOSTS))
            for h, port in HOSTS.items():
                self.assertTrue(svcs[h]["privileged"])
                self.assertTrue(any(str(p).endswith(f"{port}:22") for p in svcs[h]["ports"]))

    def test_entrypoint(self):
        t = read("images", "rocky-systemd", "entrypoint-lvm.sh")
        for w in ("losetup", "pvcreate", "vgcreate", "lvcreate", "mkfs.ext4", "mount", "/sbin/init"):
            self.assertIn(w, t)

    def test_dockerfile(self):
        t = read("images", "rocky-systemd", "Dockerfile")
        for w in ("rockylinux:9", "openssh-server", "firewalld", "chrony", "lvm2", "python3", "sudo", "rsync"):
            self.assertIn(w, t)

    def test_readme(self):
        self.assertIn("loop", read("README-lab.md"))


if __name__ == "__main__":
    unittest.main()


class FaultsMount(unittest.TestCase):
    def test_faults_mounted_readonly_on_every_node(self):
        text = (Path(__file__).resolve().parent.parent / "docker-compose.yml").read_text(encoding="utf-8")
        self.assertEqual(text.count("../faults:/opt/faults:ro"), 3)
