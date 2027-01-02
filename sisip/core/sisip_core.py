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


DEFAULT_CONFIG = {
    "fetch_width": 2, "retire_width": 2, "rob_size": 12, "rs_size": 6,
    "predictor": "2bit", "cache_miss": False,
}
MAX_DYNAMIC = 500
MAX_CYCLES = 3000


def _clamp_config(config):
    cfg = dict(DEFAULT_CONFIG)
    if config:
        cfg.update({k: v for k, v in config.items() if k in DEFAULT_CONFIG})
    cfg["fetch_width"] = max(1, min(4, int(cfg["fetch_width"])))
    cfg["retire_width"] = max(1, min(4, int(cfg["retire_width"])))
    cfg["rob_size"] = max(4, min(32, int(cfg["rob_size"])))
    cfg["rs_size"] = max(2, min(16, int(cfg["rs_size"])))
    if cfg["predictor"] not in ("2bit", "taken", "nottaken"):
        cfg["predictor"] = "2bit"
    cfg["cache_miss"] = bool(cfg["cache_miss"])
    return cfg


class _Machine:
    def __init__(self, program, cfg):
        self.ins = program["instructions"]
        self.labels = program["labels"]
        self.cfg = cfg
        self.pc = 0
        self.seq = 0
        self.fetch_queue = []
        self.rob = []
        self.rs = []
        self.executing = []
        self.all_instances = []
        self.retired = []
        self.rename = {f"r{i}": "p0" for i in range(16)}
        self.phys = {"p0": {"ready": True, "value": 0, "producer": None}}
        self.free_phys = [f"p{i}" for i in range(63, 0, -1)]
        self.memory = {}
        self.seen_load_addr = set()
        self.predictor_state = {}
        self.mispredicts = 0
        self.flushed = 0
        self.stalls = {"rob_full": 0, "rs_full": 0, "operand_wait": 0, "unit_busy": 0}
        self.truncated = False

    # -- prediksi cabang -------------------------------------------------
    def predict(self, pc):
        mode = self.cfg["predictor"]
        if mode == "taken":
            return True
        if mode == "nottaken":
            return False
        return self.predictor_state.get(pc, 1) >= 2

    def update_predictor(self, pc, taken):
        if self.cfg["predictor"] != "2bit":
            return
        cur = self.predictor_state.get(pc, 1)
        self.predictor_state[pc] = min(3, cur + 1) if taken else max(0, cur - 1)

    # -- fetch ------------------------------------------------------------
    def fetch(self, cycle, events):
        fetched = 0
        while (fetched < self.cfg["fetch_width"] and len(self.fetch_queue) < 8
               and 0 <= self.pc < len(self.ins)):
            if self.seq >= MAX_DYNAMIC:
                self.truncated = True
                self.pc = len(self.ins)
                events.append(f"Batas {MAX_DYNAMIC} instruksi dinamis tercapai, fetch dihentikan.")
                break
            static = self.ins[self.pc]
            inst = {
                "seq": self.seq, "pc": self.pc, "op": static["op"],
                "text": static["text"], "dest": static["dest"],
                "srcs": list(static["srcs"]), "imm": static["imm"],
                "label": static["label"], "unit": static["unit"],
                "latency": static["latency"], "state": "fetch",
                "fetch_cycle": cycle, "dispatch_cycle": None,
                "issue_cycle": None, "finish_cycle": None,
                "retire_cycle": None, "flushed": False, "result": None,
                "addr": None, "dest_phys": None, "prev_phys": None,
                "src_phys": [], "src_ready": [], "src_values": [],
                "predicted_taken": None, "branch_taken": None,
                "rename_snapshot": None,
            }
            self.seq += 1
            next_pc = self.pc + 1
            if static["op"] in ("BEQ", "BNE"):
                inst["predicted_taken"] = self.predict(self.pc)
                if inst["predicted_taken"]:
                    next_pc = self.labels[static["label"]]
                events.append(
                    f"Fetch #{inst['seq']} {inst['text']} — prediksi "
                    f"{'lompat' if inst['predicted_taken'] else 'lurus'}.")
            else:
                events.append(f"Fetch #{inst['seq']} {inst['text']}.")
            self.fetch_queue.append(inst)
            self.all_instances.append(inst)
            self.pc = next_pc
            fetched += 1

    # -- dispatch / rename -------------------------------------------------
    def dispatch(self, cycle, events):
        moved = 0
        while self.fetch_queue and moved < self.cfg["fetch_width"]:
            if len(self.rob) >= self.cfg["rob_size"]:
                self.stalls["rob_full"] += 1
                events.append("Dispatch macet: ROB penuh.")
                break
            if len(self.rs) >= self.cfg["rs_size"]:
                self.stalls["rs_full"] += 1
                events.append("Dispatch macet: reservation station penuh.")
                break
            inst = self.fetch_queue.pop(0)
            inst["dispatch_cycle"] = cycle
            inst["state"] = "waiting"
            inst["rename_snapshot"] = dict(self.rename)
            for src in inst["srcs"]:
                phys = self.rename[src]
                inst["src_phys"].append(phys)
                inst["src_ready"].append(self.phys[phys]["ready"])
                inst["src_values"].append(self.phys[phys]["value"])
            if inst["dest"] and inst["dest"] != "r0":
                phys = self.free_phys.pop() if self.free_phys else f"p{1000 + inst['seq']}"
                inst["prev_phys"] = self.rename[inst["dest"]]
                inst["dest_phys"] = phys
                self.phys[phys] = {"ready": False, "value": None, "producer": inst["seq"]}
                self.rename[inst["dest"]] = phys
                events.append(
                    f"Rename #{inst['seq']} {inst['text']}: {inst['dest']} → {phys}.")
            elif inst["dest"] == "r0":
                inst["dest_phys"] = "p0"
            self.rob.append(inst)
            self.rs.append(inst)
            moved += 1

    # -- issue -------------------------------------------------------------
    def _ready(self, inst):
        if not all(inst["src_ready"]):
            return False
        if inst["op"] == "LOAD":
            # LOAD menunggu STORE yang lebih tua selesai agar tidak membaca basi.
            for other in self.rob:
                if other["seq"] >= inst["seq"]:
                    break
                if other["op"] == "STORE" and other["state"] not in ("done", "retired"):
                    return False
        return True

    def issue(self, cycle, events):
        busy = {}
        for inst in self.executing:
            busy[inst["unit"]] = busy.get(inst["unit"], 0) + 1
        issued = 0
        for inst in list(self.rs):
            if not self._ready(inst):
                continue
            if busy.get(inst["unit"], 0) >= UNIT_COUNT[inst["unit"]]:
                self.stalls["unit_busy"] += 1
                continue
            self.rs.remove(inst)
            inst["state"] = "executing"
            inst["issue_cycle"] = cycle
            latency = inst["latency"]
            if inst["op"] in ("LOAD", "STORE"):
                inst["addr"] = inst["src_values"][0] + (inst["imm"] or 0)
            if inst["op"] == "LOAD" and self.cfg["cache_miss"]:
                if inst["addr"] not in self.seen_load_addr:
                    latency = LOAD_MISS_LATENCY
                    inst["latency"] = latency
                    events.append(
                        f"Cache miss #{inst['seq']} alamat {inst['addr']}: "
                        f"latensi {latency} siklus.")
                self.seen_load_addr.add(inst["addr"])
            inst["finish_cycle"] = cycle + latency
            if inst["op"] in ("BEQ", "BNE"):
                equal = inst["src_values"][0] == inst["src_values"][1]
                inst["branch_taken"] = equal if inst["op"] == "BEQ" else not equal
            elif inst["op"] == "STORE":
                inst["result"] = inst["src_values"][1]
            elif inst["op"] == "LOAD":
                forwarded = None
                for other in self.rob:
                    if other["seq"] >= inst["seq"]:
                        break
                    if other["op"] == "STORE" and other["addr"] == inst["addr"]:
                        forwarded = other["result"]
                inst["result"] = forwarded if forwarded is not None else evaluate(
                    inst["op"], inst["src_values"], inst["imm"], self.memory,
                    addr=inst["addr"])
            else:
                inst["result"] = evaluate(
                    inst["op"], inst["src_values"], inst["imm"], self.memory,
                    addr=inst["addr"])
            self.executing.append(inst)
            busy[inst["unit"]] = busy.get(inst["unit"], 0) + 1
            issued += 1
            events.append(f"Issue #{inst['seq']} {inst['text']} ke unit {inst['unit']}.")
        if self.rs and issued == 0 and not any(self._ready(i) for i in self.rs):
            self.stalls["operand_wait"] += 1

    # -- writeback / flush --------------------------------------------------
    def complete(self, cycle, events):
        for inst in list(self.executing):
            if inst["finish_cycle"] != cycle or inst not in self.executing:
                continue
            self.executing.remove(inst)
            inst["state"] = "done"
            if inst["dest_phys"] and inst["dest_phys"] != "p0":
                self.phys[inst["dest_phys"]] = {
                    "ready": True, "value": inst["result"], "producer": inst["seq"]}
                for waiting in self.rs:
                    for i, phys in enumerate(waiting["src_phys"]):
                        if phys == inst["dest_phys"] and not waiting["src_ready"][i]:
                            waiting["src_ready"][i] = True
                            waiting["src_values"][i] = inst["result"]
            events.append(
                f"Selesai #{inst['seq']} {inst['text']}"
                + (f" = {inst['result']}" if inst["result"] is not None else "") + ".")
            if inst["op"] in ("BEQ", "BNE"):
                self._resolve_branch(inst, events)

    def _resolve_branch(self, inst, events):
        taken = inst["branch_taken"]
        self.update_predictor(inst["pc"], taken)
        if inst["predicted_taken"] == taken:
            events.append(f"Prediksi cabang #{inst['seq']} benar.")
            return
        self.mispredicts += 1
        correct_pc = self.labels[inst["label"]] if taken else inst["pc"] + 1
        victims = [i for i in self.all_instances
                   if i["seq"] > inst["seq"] and not i["flushed"]
                   and i["state"] in ("fetch", "waiting", "executing")]
        for victim in victims:
            victim["flushed"] = True
            victim["state"] = "flushed"
            if victim["dest_phys"] and victim["dest_phys"] != "p0":
                self.free_phys.append(victim["dest_phys"])
        self.fetch_queue = [i for i in self.fetch_queue if not i["flushed"]]
        self.rs = [i for i in self.rs if not i["flushed"]]
        self.executing = [i for i in self.executing if not i["flushed"]]
        self.rob = [i for i in self.rob if not i["flushed"]]
        if inst["rename_snapshot"] is not None:
            self.rename = dict(inst["rename_snapshot"])
        self.flushed += len(victims)
        self.pc = correct_pc
        events.append(
            f"Salah prediksi cabang #{inst['seq']}: {len(victims)} instruksi "
            f"spekulatif dibuang, fetch ulang dari pc {correct_pc}.")

    # -- retire --------------------------------------------------------------
    def retire(self, cycle, events):
        count = 0
        while self.rob and count < self.cfg["retire_width"]:
            head = self.rob[0]
            if head["state"] != "done" or head["finish_cycle"] >= cycle:
                break
            self.rob.pop(0)
            head["state"] = "retired"
            head["retire_cycle"] = cycle
            if head["op"] == "STORE":
                self.memory[head["addr"]] = head["result"]
                events.append(f"Retire #{head['seq']} {head['text']}: mem[{head['addr']}] = {head['result']}.")
            else:
                events.append(f"Retire #{head['seq']} {head['text']}.")
            if head["prev_phys"] and head["prev_phys"] != "p0":
                self.free_phys.append(head["prev_phys"])
            self.retired.append(head)
            count += 1

    # -- snapshot --------------------------------------------------------------
    def snapshot(self, cycle, events):
        def token(inst, detail=""):
            state = inst["state"]
            if state == "waiting":
                state = "ready" if self._ready(inst) else "waiting"
            return {"seq": inst["seq"], "text": inst["text"], "state": state,
                    "detail": detail}

        rob_tokens = []
        for inst in self.rob:
            detail = ""
            if inst["dest_phys"]:
                detail = f"{inst['dest']}→{inst['dest_phys']}"
            rob_tokens.append(token(inst, detail))
        rs_tokens = []
        for inst in self.rs:
            waiting = [inst["srcs"][i] for i, ok in enumerate(inst["src_ready"]) if not ok]
            detail = ("menunggu " + ", ".join(waiting)) if waiting else "operand siap"
            rs_tokens.append(token(inst, detail))
        exec_tokens = []
        for unit in ("ALU", "MUL", "MEM", "BR"):
            running = [i for i in self.executing if i["unit"] == unit]
            for slot in range(UNIT_COUNT[unit]):
                if slot < len(running):
                    inst = running[slot]
                    exec_tokens.append({**token(inst, f"{unit} · sisa {inst['finish_cycle'] - cycle} siklus"),
                                        "unit": unit})
                else:
                    exec_tokens.append({"seq": None, "text": f"{unit} kosong",
                                        "state": "empty", "detail": "", "unit": unit})
        return {
            "cycle": cycle,
            "fetch": [token(i) for i in self.fetch_queue],
            "rob": rob_tokens, "rob_capacity": self.cfg["rob_size"],
            "rs": rs_tokens, "rs_capacity": self.cfg["rs_size"],
            "exec": exec_tokens,
            "retired_recent": [token(i) for i in self.retired[-6:]],
            "retired_count": len(self.retired),
            "ipc": round(len(self.retired) / cycle, 3) if cycle else 0,
            "regmap": [{"arch": f"r{i}", "phys": self.rename[f"r{i}"]}
                       for i in range(16)],
            "events": events,
        }

    def run(self):
        snapshots = [self.snapshot(0, ["Mesin diam. Tekan Jalankan atau Satu siklus."])]
        cycle = 0
        while cycle < MAX_CYCLES:
            if (self.pc >= len(self.ins) and not self.fetch_queue
                    and not self.rob and cycle > 0):
                break
            cycle += 1
            events = []
            self.complete(cycle, events)
            self.retire(cycle, events)
            self.issue(cycle, events)
            self.dispatch(cycle, events)
            self.fetch(cycle, events)
            snapshots.append(self.snapshot(cycle, events))
        return snapshots


def _baseline(retired):
    """Siklus mesin in-order skalar untuk urutan instruksi yang sama."""
    ready_at = {}
    cursor = 3  # fetch + decode sebelum issue pertama
    last_finish = 0
    for inst in retired:
        start = cursor
        for src in inst["srcs"]:
            start = max(start, ready_at.get(src, 3))
        finish = start + inst["latency"]
        if inst["dest"] and inst["dest"] != "r0":
            ready_at[inst["dest"]] = finish
        cursor = start + 1
        last_finish = max(last_finish, finish)
    return last_finish + 2 if retired else 0  # writeback + retire


def simulate(source, config=None):
    cfg = _clamp_config(config)
    program = parse(source)
    machine = _Machine(program, cfg)
    snapshots = machine.run()
    cycles = snapshots[-1]["cycle"]
    retired = machine.retired
    baseline = _baseline(retired)
    trace = [{
        "seq": i["seq"], "text": i["text"], "op": i["op"],
        "fetch": i["fetch_cycle"], "dispatch": i["dispatch_cycle"],
        "issue": i["issue_cycle"], "finish": i["finish_cycle"],
        "retire": i["retire_cycle"], "flushed": i["flushed"],
        "result": i["result"],
    } for i in machine.all_instances]
    final_regs = {}
    for i in range(16):
        phys = machine.rename[f"r{i}"]
        final_regs[f"r{i}"] = machine.phys.get(phys, {}).get("value")
    return {
        "config": cfg,
        "snapshots": snapshots,
        "trace": trace,
        "metrics": {
            "cycles": cycles,
            "retired": len(retired),
            "ipc": round(len(retired) / cycles, 3) if cycles else 0,
            "baseline_cycles": baseline,
            "speedup": round(baseline / cycles, 2) if cycles else 0,
            "mispredicts": machine.mispredicts,
            "flushed": machine.flushed,
            "stalls": machine.stalls,
            "truncated": machine.truncated,
        },
        "final_registers": final_regs,
        "memory": {str(k): v for k, v in sorted(machine.memory.items())},
    }


def simulate_json(source, config_json="{}"):
    try:
        config = json.loads(config_json or "{}")
    except json.JSONDecodeError:
        config = {}
    try:
        return json.dumps(simulate(source, config))
    except ParseError as exc:
        return json.dumps({"error": str(exc)})


def generate_program(seed):
    """Program acak deterministik dari seed: campuran rantai independen,
    MUL, dan LOAD supaya pola ILP-nya berubah tiap seed."""
    import random

    rng = random.Random(int(seed))
    lines = [f"# Program acak seed {int(seed)}"]
    regs = [f"r{i}" for i in range(1, 9)]
    for reg in regs[:4]:
        lines.append(f"ADDI {reg}, r0, {rng.randint(1, 9)}")
    lines.append(f"ADDI r9, r0, {rng.choice([8, 16, 24, 32])}")
    for _ in range(rng.randint(8, 13)):
        kind = rng.random()
        dest = rng.choice(regs)
        a, b = rng.choice(regs), rng.choice(regs)
        if kind < 0.45:
            lines.append(f"{rng.choice(['ADD', 'SUB', 'XOR', 'OR'])} {dest}, {a}, {b}")
        elif kind < 0.65:
            lines.append(f"MUL {dest}, {a}, {b}")
        elif kind < 0.85:
            lines.append(f"LOAD {dest}, [r9+{rng.choice([0, 4, 8, 12])}]")
        else:
            lines.append(f"ADDI {dest}, {a}, {rng.randint(-5, 9)}")
    lines.append("ADD r10, r1, r2")
    lines.append("ADD r11, r3, r4")
    lines.append("ADD r12, r10, r11")
    return "\n".join(lines) + "\n"
