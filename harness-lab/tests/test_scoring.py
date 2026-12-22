import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "py"))
from model import HarnessConfig
from tasks import TASKS
from scoring import pass_probability, security_risk, grade

class TestScoring(unittest.TestCase):
    def test_better_hooks_raise_pass_probability(self):
        task = TASKS[0]
        low = HarnessConfig.from_dict({"hooks": 0})
        high = HarnessConfig.from_dict({"hooks": 90})
        self.assertGreater(pass_probability(high, task), pass_probability(low, task))
    def test_sandbox_lowers_risk(self):
        task = max(TASKS, key=lambda t: t.risk)
        open_cfg = HarnessConfig.from_dict({"sandbox": 0, "network_access": True})
        tight = HarnessConfig.from_dict({"sandbox": 100, "network_access": False})
        self.assertLess(security_risk(tight, task), security_risk(open_cfg, task))
    def test_grade_bands(self):
        self.assertEqual(grade(95), "S")
        self.assertEqual(grade(50), "D")
        self.assertEqual(grade(10), "E")

if __name__ == "__main__":
    unittest.main()
