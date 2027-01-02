import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "core"))
from sisip_core import simulate, simulate_json  # noqa: E402
import json


def test_dependency_chain_result_and_retire_order():
    r = simulate("ADDI r1, r0, 1\nADD r1, r1, r1\nADD r1, r1, r1\nADD r1, r1, r1\n")
    assert r["final_registers"]["r1"] == 8
    retired = [t for t in r["trace"] if t["retire"] is not None]
    assert [t["seq"] for t in retired] == sorted(t["seq"] for t in retired)


def test_ilp_beats_chain_ipc():
    chain = simulate("ADDI r1, r0, 1\n" + "ADD r1, r1, r1\n" * 7)
    ilp = simulate(
        "ADDI r1, r0, 1\nADDI r2, r0, 2\nADDI r3, r0, 3\nADDI r4, r0, 4\n"
        "ADD r1, r1, r1\nADD r2, r2, r2\nADD r3, r3, r3\nADD r4, r4, r4\n")
    assert ilp["metrics"]["cycles"] < chain["metrics"]["cycles"]
    assert ilp["final_registers"]["r4"] == 8


def test_loop_flush_and_final_value():
    r = simulate(
        "ADDI r1, r0, 0\nADDI r2, r0, 5\nloop: ADD r1, r1, r2\n"
        "ADDI r2, r2, -1\nBNE r2, r0, loop\nADD r3, r1, r0\n")
    assert r["final_registers"]["r1"] == 15
    assert r["final_registers"]["r3"] == 15
    assert r["metrics"]["mispredicts"] >= 1
    assert r["metrics"]["flushed"] >= 1


def test_store_then_load_forwards():
    r = simulate(
        "ADDI r2, r0, 16\nADDI r1, r0, 42\nSTORE [r2+0], r1\nLOAD r3, [r2+0]\n")
    assert r["final_registers"]["r3"] == 42
    assert r["memory"] == {"16": 42}


def test_cache_miss_is_slower():
    src = "ADDI r2, r0, 16\nLOAD r1, [r2+0]\nADD r3, r1, r1\n"
    hit = simulate(src)
    miss = simulate(src, {"cache_miss": True})
    assert miss["metrics"]["cycles"] > hit["metrics"]["cycles"]


def test_rob_full_stalls_but_finishes():
    src = "\n".join(f"ADDI r{i % 8 + 1}, r0, {i}" for i in range(24)) + "\n"
    r = simulate(src, {"rob_size": 4, "rs_size": 2, "fetch_width": 4})
    assert r["metrics"]["retired"] == 24


def test_simulate_json_error():
    out = json.loads(simulate_json("JMP r1\n"))
    assert "error" in out
