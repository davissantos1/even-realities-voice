import importlib.util
import re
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


class WorkflowActionPinTests(unittest.TestCase):
    def test_all_external_actions_use_full_commit_shas(self):
        root = Path(__file__).resolve().parents[1]
        workflows = root / ".github" / "workflows"
        mutable = []
        for path in workflows.glob("*.yml"):
            for line_number, line in enumerate(path.read_text().splitlines(), start=1):
                if line.lstrip().startswith("#"):
                    continue
                match = re.search(r"\buses:\s*([^\s#]+)", line)
                if match and not re.fullmatch(r"[^@]+@[0-9a-fA-F]{40}", match.group(1)):
                    mutable.append(f"{path.relative_to(root)}:{line_number}")
        self.assertEqual(mutable, [], f"Actions must be pinned to full SHAs: {mutable}")


if __name__ == "__main__":
    unittest.main()
