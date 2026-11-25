import importlib.util
import sys
import tempfile
import unittest
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("gate_check.py")
SPEC = importlib.util.spec_from_file_location("gate_check", MODULE_PATH)
gate_check = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = gate_check
SPEC.loader.exec_module(gate_check)


class CheckTestsExistTests(unittest.TestCase):
    def test_detects_mjs_test_files_in_nested_test_directory(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            test_file = root / "server" / "test" / "google.test.mjs"
            test_file.parent.mkdir(parents=True)
            test_file.write_text("// test", encoding="utf-8")

            result = gate_check.check_tests_exist(root)

        self.assertEqual(result.status, "PASS")
        self.assertEqual(result.detalhe, "server/test")


if __name__ == "__main__":
    unittest.main()
