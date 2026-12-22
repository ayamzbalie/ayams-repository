import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "py"))
from tasks import TASKS, CATEGORIES

class TestTasks(unittest.TestCase):
    def test_dataset_size_and_unique_ids(self):
        self.assertEqual(len(TASKS), 18)
        self.assertEqual(len({t.id for t in TASKS}), 18)
    def test_categories_cover_work_types(self):
        for expected in ["Bugfix", "Fitur", "Refactor", "Keamanan", "Migrasi"]:
            self.assertIn(expected, CATEGORIES)
    def test_values_in_range(self):
        for t in TASKS:
            for v in [t.difficulty, t.ambiguity, t.risk, t.context_need, t.tool_need]:
                self.assertGreaterEqual(v, 0)
                self.assertLessEqual(v, 1)
            self.assertGreater(t.base_tokens_k, 0)
            self.assertGreater(t.base_minutes, 0)

if __name__ == "__main__":
    unittest.main()
