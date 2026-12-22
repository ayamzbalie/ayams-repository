import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "py"))
from simulate import simulate
from presets import preset_config

class TestRecommend(unittest.TestCase):
    def test_minimal_gets_sandbox_advice(self):
        r = simulate(preset_config("Minimal", seed=2, trials=360))
        titles = " ".join(x["title"] for x in r["recommendations"])
        self.assertIn("sandbox", titles.lower())
    def test_recommendations_capped(self):
        r = simulate(preset_config("Minimal", seed=2, trials=360))
        self.assertLessEqual(len(r["recommendations"]), 6)

if __name__ == "__main__":
    unittest.main()
