import os, sys, unittest, json
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "py"))
from simulate import simulate, simulate_json, compare_presets
from presets import preset_config

class TestSimulate(unittest.TestCase):
    def test_deterministic_seed(self):
        a = simulate(preset_config("Seimbang", seed=7, trials=360))
        b = simulate(preset_config("Seimbang", seed=7, trials=360))
        self.assertEqual(a["summary"], b["summary"])
    def test_strict_beats_minimal_on_risk(self):
        strict = simulate(preset_config("Ketat", seed=3, trials=720))
        minimal = simulate(preset_config("Minimal", seed=3, trials=720))
        self.assertLess(strict["summary"]["security_risk"], minimal["summary"]["security_risk"])
        self.assertGreater(strict["summary"]["pass_rate"], minimal["summary"]["pass_rate"])
    def test_shape(self):
        r = simulate(preset_config("Cepat", seed=1, trials=360))
        self.assertEqual(len(r["tasks"]), 18)
        self.assertTrue(r["categories"])
        self.assertTrue(r["recommendations"])
    def test_json_round_trip_and_comparison(self):
        payload = json.dumps({"config": preset_config("Seimbang", seed=5, trials=360)})
        out = json.loads(simulate_json(payload))
        self.assertEqual(len(out["comparison"]), 4)
    def test_compare_sorted(self):
        rows = compare_presets(seed=9, trials=360)
        scores = [r["score"] for r in rows]
        self.assertEqual(scores, sorted(scores, reverse=True))

if __name__ == "__main__":
    unittest.main()
