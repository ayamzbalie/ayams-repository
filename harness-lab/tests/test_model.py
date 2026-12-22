import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "py"))
from model import HarnessConfig

class TestModel(unittest.TestCase):
    def test_clamps_sliders(self):
        cfg = HarnessConfig.from_dict({"instruction": 250, "hooks": -5})
        self.assertEqual(cfg.instruction, 100)
        self.assertEqual(cfg.hooks, 0)
    def test_clamps_budget_retry_trials(self):
        cfg = HarnessConfig.from_dict({"token_budget_k": 9999, "retry": 99, "trials": 1})
        self.assertEqual(cfg.token_budget_k, 400)
        self.assertEqual(cfg.retry, 5)
        self.assertEqual(cfg.trials, 90)
    def test_defaults(self):
        cfg = HarnessConfig.from_dict({})
        self.assertEqual(cfg.preset, "Seimbang")
        self.assertFalse(cfg.network_access)

if __name__ == "__main__":
    unittest.main()
