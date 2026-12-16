# AyamBit — Chat AI Lokal BitNet

Aplikasi chat ala ChatGPT yang otaknya **Microsoft BitNet b1.58 2B4T** — model AI
1.58-bit open-source yang jalan **100% lokal di CPU**. Tanpa internet saat dipakai,
tanpa API key, **tanpa limit kuota**. Sekali setup, gratis selamanya.

> Catatan: ini aplikasi **lokal**, bukan situs statis. File HTML/CSS/JS-nya butuh
> `server.py` (Python) + model BitNet di komputer yang sama. GitHub Pages hanya
> tempat menyimpan kodenya, tidak bisa menjalankan modelnya.

## Cara jalanin (setelah setup)

```bash
python3 server.py
```

Lalu buka **http://localhost:8765** di browser. Selesai.

## Setup pertama kali

Butuh: Python 3, git, cmake, compiler C++ (g++/clang), koneksi internet untuk
download awal (±1,2 GB).

```bash
# 1. Ambil kode inference resmi Microsoft (bitnet.cpp)
git clone --recursive https://github.com/microsoft/BitNet.git bitnet.cpp
cd bitnet.cpp

# 2. Siapkan environment Python untuk script setup-nya
python3 -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# 3. Download model GGUF + build (script resmi Microsoft)
python setup_env.py --hf-repo microsoft/bitnet-b1.58-2B-4T-gguf --quant-type i2_s
cd ..
```

Script `setup_env.py` mengunduh model dari Hugging Face
(`microsoft/bitnet-b1.58-2B-4T-gguf`, sekitar 1,1 GB (termasuk embedding)) dan membangun binary
`llama-cli` di `bitnet.cpp/build/bin/`. Server AyamBit otomatis menemukan binary
dan file `.gguf`-nya. Kalau lokasinya beda, arahkan manual:

```bash
AYAMBIT_BIN=/path/ke/llama-cli AYAMBIT_MODEL=/path/ke/model.gguf python3 server.py
```

Alternatif download model manual: ambil file `.gguf` dari
https://huggingface.co/microsoft/bitnet-b1.58-2B-4T-gguf lalu taruh di folder
`models/` di sebelah `server.py`.

## Fitur

- UI chat dark mode ala ChatGPT (orisinal): sidebar riwayat, bubble chat,
  markdown + blok kode, indikator mengetik, jawaban streaming
- **RAG lokal**: dokumen `.md`/`.txt` di folder `knowledge/` (atau tambah lewat
  panel 📚 Knowledge: tempel teks / upload file) diindeks dengan **BM25 murni
  Python**; chunk paling relevan disuntikkan ke prompt dan jawaban menampilkan
  chip "📚 Memakai N sumber" yang bisa diklik untuk melihat kutipannya
- **Memory jangka panjang**: fakta tentang user tersimpan di `memory.json` dan
  disuntikkan ke system prompt. Sebagian tercatat otomatis dari chat
  ("nama saya …", "saya suka …", "tolong ingat …"), sisanya bisa ditambah/hapus
  manual di panel 🧠 Memory
- **System prompt "AyamBit Pro"**: persona bawaan yang menyugesti model berperilaku
  seperti model pro — berpikir langkah demi langkah, inti dulu baru detail, contoh
  konkret, jujur saat tidak tahu, kode lengkap + penjelasan, fakta dijawab langsung.
  Prompt-nya Bahasa Inggris (model lebih nurut) tapi menginstruksikan menjawab dalam
  bahasa user. Bisa diedit/reset di panel ⚙️ Pengaturan. Jujur saja: ini sugesti
  prompt, **bukan** mengubah kemampuan dasar model 2B-nya
- **Pengaturan generasi** dari UI: temperature, max tokens, top-p (tersimpan di
  `settings.json`, diteruskan ke llama-cli)
- **Tools aman**: kalkulator (evaluasi ekspresi matematika via AST terbatas,
  mis. "Berapa 1234 × 56?") dan tanggal/waktu sekarang ("sekarang tanggal
  berapa?"). Hasil tool ditampilkan sebagai chip di jawaban dan disuntikkan ke
  konteks model
- **Ringkasan riwayat**: pesan lama yang terpotong context 4K diringkas secara
  ekstraktif (kalimat pertama tiap pesan) dan tetap dibawa sebagai konteks
- Riwayat chat tersimpan di localStorage browser; bisa chat baru & hapus chat
- Enter kirim, Shift+Enter baris baru; responsif di HP
- Badge status model (siap/belum) dari endpoint `/api/status`
- Server Python stdlib saja — tidak perlu `pip install` apa pun untuk servernya

## Keterbatasan (jujur)

- **Kualitas kelas model 2B**: enak buat chat ringan, ringkasan, ide, dan kode
  sederhana. Untuk coding kompleks/reasoning dalam, model besar tetap menang.
  Bahasa Indonesianya juga lemah — jawaban kadang kacau/repetitif meski konteks
  RAG/tool/memory sudah disuntikkan dengan benar; chip sumber/tool di UI tetap
  menampilkan data pastinya.
- **RAG-nya BM25 (kata kunci), bukan embedding semantik**: dokumen ketemu kalau
  kata-katanya mirip pertanyaan. Sinonim/parafrase jauh bisa tidak terambil.
- **Context 4.096 token**: riwayat panjang diringkas/dipotong otomatis; file
  kode raksasa tidak muat sekali baca.
- **Kecepatan CPU**: tergantung prosesor, umumnya belasan token/detik di laptop
  modern. Jawaban panjang terasa menunggu — makanya ada streaming.
- Satu inference dalam satu waktu (antre), karena CPU dipakai penuh.

## Struktur file

| File | Isi |
|---|---|
| `index.html`, `style.css`, `app.js` | UI chat + panel Knowledge/Memory/Pengaturan |
| `server.py` | Server lokal + RAG BM25 + memory + tools + jembatan ke bitnet.cpp |
| `knowledge/*.md` | Dokumen bahan RAG (contoh bawaan disertakan) |
| `knowledge_index.json` | Indeks BM25 hasil generate (tidak ikut repo) |
| `memory.json`, `settings.json` | Memory & pengaturan user (tidak ikut repo) |
| `bitnet.cpp/` | Kode inference Microsoft (hasil clone, tidak ikut repo) |
| `models/*.gguf` | Bobot model (download sendiri, tidak ikut repo) |
