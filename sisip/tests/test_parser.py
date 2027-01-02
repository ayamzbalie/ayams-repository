import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "core"))
from sisip_core import ParseError, evaluate, parse  # noqa: E402


def test_parse_alu_and_immediate():
    prog = parse("ADDI r1, r0, 5\nADD r2, r1, r1\nMUL r3, r2, r1\n")
    ops = [i["op"] for i in prog["instructions"]]
    assert ops == ["ADDI", "ADD", "MUL"]
    assert prog["instructions"][1]["srcs"] == ["r1", "r1"]
    assert prog["instructions"][2]["latency"] == 3
    assert prog["instructions"][2]["unit"] == "MUL"


def test_parse_memory_and_branch_labels():
    prog = parse("loop: LOAD r1, [r2+8]\nSTORE [r2-4], r1\nBNE r1, r0, loop\n")
    assert prog["labels"]["loop"] == 0
    assert prog["instructions"][0]["imm"] == 8
    assert prog["instructions"][1]["imm"] == -4
    assert prog["instructions"][2]["label"] == "loop"


def test_parse_rejects_unknown_op_and_bad_register():
    for src in ("JMP r1\n", "ADD r99, r1, r2\n", "LOAD r1, r2\n", "BEQ r1, r2, hilang\n"):
        try:
            parse(src)
        except ParseError:
            continue
        raise AssertionError(f"seharusnya gagal: {src!r}")


def test_parse_empty_program():
    try:
        parse("# hanya komentar\n")
    except ParseError:
        return
    raise AssertionError("program kosong harus ditolak")


def test_evaluate():
    assert evaluate("ADD", [2, 3], None, {}) == 5
    assert evaluate("MUL", [4, 5], None, {}) == 20
    assert evaluate("ADDI", [7], -2, {}) == 5
    assert evaluate("LOAD", [0], 0, {16: 99}, addr=16) == 99
