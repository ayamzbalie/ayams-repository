import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "py"))
from presets import PRESETS, PRESET_NOTES, preset_config
from model import HarnessConfig

class TestPresets(unittest.TestCase):
    def test_four_presets_with_notes(self):
        self.assertEqual(set(PRESETS), {"Minimal", "Seimbang", "Ketat", "Cepat"})
        self.assertEqual(set(PRESET_NOTES), set(PRESETS))
    def test_presets_are_valid_configs(self):
        for name in PRESETS:
            cfg = HarnessConfig.from_dict(preset_config(name, seed=11, trials=540))
            self.assertEqual(cfg.preset, name)
            self.assertEqual(cfg.seed, 11)
    def test_strict_is_tighter_than_minimal(self):
        self.assertGreater(PRESETS["Ketat"]["sandbox"], PRESETS["Minimal"]["sandbox"])
        self.assertGreater(PRESETS["Ketat"]["review"], PRESETS["Minimal"]["review"])

if __name__ == "__main__":
    unittest.main()
