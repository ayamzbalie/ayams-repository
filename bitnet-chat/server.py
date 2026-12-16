#!/usr/bin/env python3
"""AyamBit — server chat lokal BitNet (Python stdlib saja).

Jalankan:  python3 server.py
Lalu buka: http://localhost:8765

Konfigurasi lewat environment variable (opsional):
  AYAMBIT_PORT   port server (default 8765)
  AYAMBIT_BIN    path binary inference bitnet.cpp (llama-cli)
  AYAMBIT_MODEL  path file model .gguf
  AYAMBIT_THREADS jumlah thread CPU (default: semua core, maks 8)
"""
import json
import os
import re
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("AYAMBIT_PORT", "8765"))
THREADS = os.environ.get("AYAMBIT_THREADS", str(min(8, os.cpu_count() or 4)))
CTX = 4096
MAX_NEW = 256
LOCK = threading.Lock()  # satu inference dalam satu waktu (CPU)

BIN_CANDIDATES = [
    os.environ.get("AYAMBIT_BIN", ""),
    str(ROOT / "bitnet.cpp" / "build" / "bin" / "llama-cli"),
    str(ROOT / "bitnet.cpp" / "build" / "bin" / "main"),
    str(ROOT / "build" / "bin" / "llama-cli"),
]
MODEL_CANDIDATES = [
    os.environ.get("AYAMBIT_MODEL", ""),
    str(ROOT / "models" / "ggml-model-i2_s.gguf"),
    str(ROOT / "models" / "bitnet-b1.58-2B-4T.gguf"),
    str(ROOT / "model.gguf"),
]


def find(candidates, pattern=None):
    for c in candidates:
        if c and Path(c).is_file():
            return c
    if pattern:
        for p in sorted(ROOT.rglob(pattern)):
            if ".git" not in str(p):
                return str(p)
    return None


def binary_path():
    return find(BIN_CANDIDATES, "llama-cli")


def model_path():
    return find(MODEL_CANDIDATES, "*.gguf")


def status():
    b, m = binary_path(), model_path()
    if b and m:
        return {"ready": True, "model": "BitNet b1.58 2B4T",
                "detail": "Model lokal siap di CPU, tanpa limit kuota."}
    missing = []
    if not b:
        missing.append("binary bitnet.cpp (llama-cli) belum ada — build dulu, lihat README")
    if not m:
        missing.append("file model .gguf belum ada — download dulu, lihat README")
    return {"ready": False, "model": "BitNet b1.58 2B4T", "detail": "; ".join(missing)}


SYSTEM = ("You are AyamBit, a friendly AI assistant running locally. "
          "Answer helpfully and concisely. Reply in the same language as the user.")


def build_transcript(messages):
    """Riwayat jadi satu prompt; potong dari depan agar muat context 4096."""
    budget_chars = (CTX - MAX_NEW - 256) * 4
    turns, total = [], 0
    for m in reversed(messages):
        content = str(m.get("content", ""))[:6000]
        total += len(content) + 24
        if total > budget_chars and turns:
            break
        turns.append((m.get("role", "user"), content))
    turns.reverse()
    if len(turns) == 1:
        return turns[0][1]
    parts = []
    for role, content in turns[:-1]:
        who = "Assistant" if role == "assistant" else "Human"
        parts.append(f"{who}: {content}")
    parts.append("Human: " + turns[-1][1])
    return "\n\n".join(parts)


def run_inference(messages, emit):
    """Jalankan llama-cli single-turn, stream jawaban bersih lewat emit().
    Mengembalikan (teks_penuh, detik, perkiraan_token)."""
    b, m = binary_path(), model_path()
    if not b or not m:
        raise RuntimeError(status()["detail"])
    prompt = build_transcript(messages)
    cmd = [b, "-m", m, "-sys", SYSTEM, "-p", prompt, "-n", str(MAX_NEW),
           "-c", str(CTX), "-t", THREADS, "--temp", "0.6", "--top-p", "0.9",
           "--repeat-penalty", "1.15", "-r", "Human:",
           "--single-turn", "--simple-io", "--log-disable"]
    t0 = time.time()
    proc = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, text=True, bufsize=1)
    raw, emitted, started = "", "", False
    stop_markers = ["\n[ Prompt:", "\nHuman:", "\nBITNETAssistant:", "\nExiting"]
    try:
        while True:
            chunk = proc.stdout.read(48)
            if not chunk:
                break
            raw += chunk
            if not started:
                # Jawaban mulai setelah baris echo prompt "> ..."
                marker = "> " + prompt.split("\n")[0][:60]
                idx = raw.find(marker)
                if idx < 0:
                    continue
                rest = raw[idx + len(marker):]
                nl = rest.find("\n")
                if nl < 0:
                    continue
                started = True
                raw = rest[nl + 1:]
            text = raw
            for sm in stop_markers:
                j = text.find(sm)
                if j >= 0:
                    text = text[:j]
            text = text.lstrip("\n").removeprefix("BITNETAssistant:").lstrip(" :\n")
            if len(text) > len(emitted):
                emit(text[len(emitted):])
                emitted = text
        proc.wait(timeout=30)
    except subprocess.TimeoutExpired:
        proc.kill()
    finally:
        if proc.poll() is None:
            proc.kill()
    full = emitted.strip()
    return full, time.time() - t0, max(1, len(full) // 4)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        sys.stderr.write("[ayambit] " + (fmt % args) + "\n")

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/status":
            return self.send_json(status())
        files = {"/": "index.html", "/index.html": "index.html",
                 "/style.css": "style.css", "/app.js": "app.js"}
        name = files.get(self.path.split("?")[0])
        if not name:
            return self.send_json({"error": "tidak ditemukan"}, 404)
        p = ROOT / name
        if not p.is_file():
            return self.send_json({"error": name + " tidak ada"}, 404)
        body = p.read_bytes()
        ctype = {"index.html": "text/html", "style.css": "text/css",
                 "app.js": "application/javascript"}[name]
        self.send_response(200)
        self.send_header("Content-Type", ctype + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/chat":
            return self.send_json({"error": "tidak ditemukan"}, 404)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length) or b"{}")
            messages = data.get("messages") or []
            if not messages:
                raise ValueError("messages kosong")
        except Exception as e:
            return self.send_json({"error": f"request tidak valid: {e}"}, 400)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()

        def emit(delta):
            payload = json.dumps({"delta": delta}, ensure_ascii=False)
            self.wfile.write(f"data: {payload}\n\n".encode())
            self.wfile.flush()

        with LOCK:
            try:
                full, secs, toks = run_inference(messages, emit)
                meta = json.dumps({"done": True, "seconds": round(secs, 1),
                                   "tokens_approx": toks,
                                   "tok_per_sec_approx": round(toks / secs, 1) if secs else None},
                                  ensure_ascii=False)
                self.wfile.write(f"data: {meta}\n\n".encode())
            except Exception as e:
                payload = json.dumps({"error": str(e)}, ensure_ascii=False)
                self.wfile.write(f"data: {payload}\n\n".encode())
            self.wfile.write(b"data: [DONE]\n\n")
            self.wfile.flush()


if __name__ == "__main__":
    s = status()
    print(f"AyamBit jalan di http://localhost:{PORT}")
    print("Status model:", "SIAP" if s["ready"] else "BELUM SIAP — " + s["detail"])
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
