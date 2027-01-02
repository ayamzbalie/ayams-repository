import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "core"))
from sisip_core import generate_program, parse, simulate  # noqa: E402


def test_generator_deterministic_and_parseable():
    a = generate_program(42)
    assert a == generate_program(42)
    assert a != generate_program(43)
    prog = parse(a)
    assert len(prog["instructions"]) >= 12


def test_generated_program_simulates():
    for seed in range(10):
        r = simulate(generate_program(seed), {"cache_miss": seed % 2 == 0})
        assert r["metrics"]["retired"] > 0
        assert r["metrics"]["cycles"] > 0
