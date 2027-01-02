"""Inti Sisip: parser assembly mini dan simulator CPU out-of-order.

Modelnya Tomasulo yang disederhanakan untuk belajar: rename register ke
register fisik, reservation station, unit eksekusi berlatensi, reorder
buffer untuk retire berurutan, dan prediksi cabang dengan flush spekulatif.
Berjalan apa adanya di CPython (uji) dan di browser lewat Pyodide.
"""

import json
import re

LATENCY = {
    "ADD": 1, "SUB": 1, "AND": 1, "OR": 1, "XOR": 1, "ADDI": 1,
    "MUL": 3, "LOAD": 4, "STORE": 2, "BEQ": 1, "BNE": 1, "NOP": 1,
}
LOAD_MISS_LATENCY = 12
UNIT = {
    "ADD": "ALU", "SUB": "ALU", "AND": "ALU", "OR": "ALU", "XOR": "ALU",
    "ADDI": "ALU", "NOP": "ALU", "MUL": "MUL", "LOAD": "MEM",
    "STORE": "MEM", "BEQ": "BR", "BNE": "BR",
}
UNIT_COUNT = {"ALU": 2, "MUL": 1, "MEM": 1, "BR": 1}
REG_RE = re.compile(r"^r([0-9]|1[0-5])$")
LABEL_RE = re.compile(r"^([A-Za-z_][A-Za-z0-9_]*):$")
MEM_RE = re.compile(r"^\[\s*(r(?:[0-9]|1[0-5]))\s*(?:([+-])\s*(\d+))?\s*\]$")


class ParseError(ValueError):
    pass


def _reg(token, line_no):
    token = token.strip().lower()
    if not REG_RE.match(token):
        raise ParseError(f"Baris {line_no}: register tidak dikenal: {token!r} (pakai r0-r15)")
    return token


def _imm(token, line_no):
    try:
        return int(token.strip(), 0)
    except ValueError:
        raise ParseError(f"Baris {line_no}: immediate bukan angka: {token.strip()!r}")


def _mem(token, line_no):
    m = MEM_RE.match(token.strip().lower())
    if not m:
        raise ParseError(f"Baris {line_no}: alamat harus berbentuk [ra+imm], dapat {token.strip()!r}")
    imm = int(m.group(3) or 0)
    if m.group(2) == "-":
        imm = -imm
    return m.group(1), imm


def parse(source):
    """Ubah teks assembly menjadi daftar instruksi statis + tabel label."""
    instructions = []
    labels = {}
    pending_labels = []
    for line_no, raw in enumerate(source.splitlines(), 1):
        text = raw.split("#", 1)[0].strip()
        if not text:
            continue
        m = LABEL_RE.match(text)
        if m:
            pending_labels.append((m.group(1), line_no))
            continue
        if ":" in text and text.split(":", 1)[0].strip().isidentifier():
            head, rest = text.split(":", 1)
            pending_labels.append((head.strip(), line_no))
            text = rest.strip()
            if not text:
                continue
        parts = text.split(None, 1)
        op = parts[0].upper()
        if op not in LATENCY:
            raise ParseError(
                f"Baris {line_no}: instruksi tidak dikenal: {parts[0]!r}. "
                f"Pilihan: {', '.join(sorted(LATENCY))}")
        args = [a.strip() for a in parts[1].split(",")] if len(parts) > 1 else []
        ins = {"op": op, "dest": None, "srcs": [], "imm": None, "label": None,
               "line": line_no, "text": text.upper() if op == "NOP" else _canonical(op, args),
               "unit": UNIT[op], "latency": LATENCY[op]}
        if op in ("ADD", "SUB", "AND", "OR", "XOR", "MUL"):
            if len(args) != 3:
                raise ParseError(f"Baris {line_no}: {op} butuh rd, ra, rb")
            ins["dest"] = _reg(args[0], line_no)
            ins["srcs"] = [_reg(args[1], line_no), _reg(args[2], line_no)]
        elif op == "ADDI":
            if len(args) != 3:
                raise ParseError(f"Baris {line_no}: ADDI butuh rd, ra, imm")
            ins["dest"] = _reg(args[0], line_no)
            ins["srcs"] = [_reg(args[1], line_no)]
            ins["imm"] = _imm(args[2], line_no)
        elif op == "LOAD":
            if len(args) != 2:
                raise ParseError(f"Baris {line_no}: LOAD butuh rd, [ra+imm]")
            ins["dest"] = _reg(args[0], line_no)
            base, imm = _mem(args[1], line_no)
            ins["srcs"] = [base]
            ins["imm"] = imm
        elif op == "STORE":
            if len(args) != 2:
                raise ParseError(f"Baris {line_no}: STORE butuh [ra+imm], rb")
            base, imm = _mem(args[0], line_no)
            ins["srcs"] = [base, _reg(args[1], line_no)]
            ins["imm"] = imm
        elif op in ("BEQ", "BNE"):
            if len(args) != 3:
                raise ParseError(f"Baris {line_no}: {op} butuh ra, rb, label")
            ins["srcs"] = [_reg(args[0], line_no), _reg(args[1], line_no)]
            ins["label"] = args[2]
        elif op == "NOP":
            if args:
                raise ParseError(f"Baris {line_no}: NOP tidak mengambil argumen")
        for name, lab_line in pending_labels:
            if name in labels:
                raise ParseError(f"Baris {lab_line}: label {name!r} didefinisikan dua kali")
            labels[name] = len(instructions)
        pending_labels = []
        instructions.append(ins)
    for name, lab_line in pending_labels:
        if name in labels:
            raise ParseError(f"Baris {lab_line}: label {name!r} didefinisikan dua kali")
        labels[name] = len(instructions)
    if not instructions:
        raise ParseError("Program kosong: tulis minimal satu instruksi.")
    for ins in instructions:
        if ins["label"] is not None and ins["label"] not in labels:
            raise ParseError(f"Baris {ins['line']}: label tujuan tidak ada: {ins['label']!r}")
    return {"instructions": instructions, "labels": labels}


def _canonical(op, args):
    return op + (" " + ", ".join(a.lower() if a.lower().startswith("r") else a for a in args) if args else "")


def initial_memory(addr):
    """Isi memori awal yang deterministik supaya hasil bisa diramal."""
    return (addr * 7 + 3) % 1000


def evaluate(op, values, imm, memory, addr=None):
    """Hitung hasil fungsional satu instruksi dari nilai operandnya."""
    if op == "ADD":
        return values[0] + values[1]
    if op == "SUB":
        return values[0] - values[1]
    if op == "AND":
        return values[0] & values[1]
    if op == "OR":
        return values[0] | values[1]
    if op == "XOR":
        return values[0] ^ values[1]
    if op == "ADDI":
        return values[0] + imm
    if op == "MUL":
        return values[0] * values[1]
    if op == "LOAD":
        return memory.get(addr, initial_memory(addr))
    return None
