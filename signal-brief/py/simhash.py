"""SimHash 64-bit: teks mirip menghasilkan sidik jari yang mirip."""
import hashlib

BITS = 64


def _hash64(term):
    digest = hashlib.blake2b(term.encode("utf-8"), digest_size=8).digest()
    return int.from_bytes(digest, "little")


def simhash(counts):
    """counts: Counter istilah -> bobot. Kembalikan int 64-bit."""
    vector = [0] * BITS
    for term, weight in counts.items():
        h = _hash64(term)
        for bit in range(BITS):
            vector[bit] += weight if (h >> bit) & 1 else -weight
    out = 0
    for bit, value in enumerate(vector):
        if value > 0:
            out |= 1 << bit
    return out


def hamming(a, b):
    return bin(a ^ b).count("1")


def similarity(a, b):
    """1.0 bila identik, 0.0 bila berlawanan di semua bit."""
    return 1.0 - hamming(a, b) / BITS


def fingerprint_hex(value):
    return format(value, "016x")
