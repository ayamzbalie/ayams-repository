"""Uji inti SignalBrief. Jalankan: python3 tests/test_radar.py"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "py"))

import parsefeed
import radar
import scoring
import simhash as sh
import textnorm


def test_tokens():
    assert textnorm.tokens("Agent dan MCP untuk Harness!") == ["agent", "mcp", "harness"]
    assert textnorm.tokens("Café résumé") == ["cafe", "resume"]
    counts = textnorm.term_counts("agent agent", "agent", ["mcp"])
    assert counts["agent"] == 3 * 2 + 1
    assert counts["mcp"] == 2


def test_simhash():
    a = sh.simhash(textnorm.term_counts("agent coding mcp harness", "perkakas agent", []))
    b = sh.simhash(textnorm.term_counts("agent coding mcp harness", "perkakas agent", []))
    c = sh.simhash(textnorm.term_counts("resep masakan rumahan", "bumbu dapur keluarga", []))
    assert a == b and sh.hamming(a, b) == 0
    assert sh.hamming(a, c) > 12
    assert len(sh.fingerprint_hex(a)) == 16
