import unittest


class Smoke(unittest.TestCase):
    def test_smoke_imports(self):
        import inspector  # noqa: F401


if __name__ == "__main__":
    unittest.main()
