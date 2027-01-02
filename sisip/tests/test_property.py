import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "core"))
from sisip_core import evaluate, generate_program, initial_memory, parse, simulate  # noqa: E402


def interpret(source):
    """Interpreter fungsional berurutan sebagai pembanding kebenaran."""
    prog = parse(source)
    regs = {f"r{i}": 0 for i in range(16)}
    memory = {}
    pc = 0
    steps = 0
    while 0 <= pc < len(prog["instructions"]) and steps < 5000:
        ins = prog["instructions"][pc]
        steps += 1
        values = [regs[s] for s in ins["srcs"]]
        if ins["op"] in ("BEQ", "BNE"):
            equal = values[0] == values[1]
            taken = equal if ins["op"] == "BEQ" else not equal
            pc = prog["labels"][ins["label"]] if taken else pc + 1
            continue
        if ins["op"] == "STORE":
            memory[values[0] + (ins["imm"] or 0)] = values[1]
        elif ins["dest"] and ins["dest"] != "r0":
            addr = values[0] + (ins["imm"] or 0) if ins["op"] == "LOAD" else None
            regs[ins["dest"]] = evaluate(ins["op"], values, ins["imm"], memory, addr=addr)
        pc += 1
    return regs, {str(k): v for k, v in memory.items()}


def test_random_programs_match_interpreter():
    for seed in range(25):
        src = generate_program(seed)
        expected_regs, _ = interpret(src)
        result = simulate(src, {"cache_miss": seed % 3 == 0})
        for reg, value in expected_regs.items():
            assert result["final_registers"][reg] == value, (seed, reg)


def test_loop_programs_match_interpreter():
    for n in (1, 3, 8, 13):
        src = (f"ADDI r1, r0, 0\nADDI r2, r0, {n}\nloop: ADD r1, r1, r2\n"
               "ADDI r2, r2, -1\nBNE r2, r0, loop\nADD r3, r1, r0\n")
        expected_regs, _ = interpret(src)
        for predictor in ("2bit", "taken", "nottaken"):
            result = simulate(src, {"predictor": predictor})
            assert result["final_registers"]["r1"] == expected_regs["r1"]
            assert result["final_registers"]["r3"] == expected_regs["r3"]


def test_store_load_program_matches_interpreter():
    src = ("ADDI r2, r0, 16\nADDI r1, r0, 42\nSTORE [r2+0], r1\n"
           "ADDI r1, r0, 7\nSTORE [r2+4], r1\nLOAD r3, [r2+0]\nLOAD r4, [r2+4]\n"
           "ADD r5, r3, r4\n")
    expected_regs, expected_mem = interpret(src)
    result = simulate(src)
    assert result["final_registers"]["r5"] == expected_regs["r5"] == 49
    assert result["memory"] == expected_mem


def test_snapshot_invariants():
    result = simulate(generate_program(7), {"rob_size": 8, "rs_size": 4})
    cycles = [s["cycle"] for s in result["snapshots"]]
    assert cycles == list(range(len(cycles)))
    for snap in result["snapshots"]:
        assert len(snap["rob"]) <= snap["rob_capacity"]
        assert len(snap["rs"]) <= snap["rs_capacity"]
    retired = [t for t in result["trace"] if t["retire"] is not None]
    assert [t["seq"] for t in retired] == sorted(t["seq"] for t in retired)
    assert result["metrics"]["retired"] == len(retired)
