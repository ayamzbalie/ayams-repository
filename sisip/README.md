# Sisip

Simulator pipeline CPU out-of-order interaktif. Tulis program assembly mini,
lalu langkahi siklusnya satu per satu: instruksi di-rename ke register fisik,
menunggu operand di reservation station, dieksekusi menyela urutan program,
dan pensiun berurutan lewat reorder buffer (ROB). Salah prediksi cabang
membuang instruksi spekulatif — biayanya terlihat langsung di diagram waktu.

Inti simulasi ditulis dalam Python (`core/sisip_core.py`) dan berjalan lokal
di browser lewat Pyodide. JavaScript hanya mengurus antarmuka.

## Menjalankan

Buka `index.html` lewat server statis apa pun, misalnya:

```sh
python3 -m http.server 8000
# lalu buka http://localhost:8000/sisip/
```

## Uji inti

```sh
python3 sisip/tests/run_all.py
# atau: python3 -m pytest sisip/tests -q
```

## Bahasa assembly

| Instruksi | Arti | Latensi |
| --- | --- | --- |
| `ADD/SUB/AND/OR/XOR rd, ra, rb` | operasi ALU | 1 siklus |
| `ADDI rd, ra, imm` | ALU dengan immediate | 1 siklus |
| `MUL rd, ra, rb` | perkalian | 3 siklus |
| `LOAD rd, [ra+imm]` | baca memori | 4 siklus, 12 bila cache miss |
| `STORE [ra+imm], rb` | tulis memori | 2 siklus |
| `BEQ/BNE ra, rb, label` | cabang bersyarat | 1 siklus |
| `NOP` | tanpa operasi | 1 siklus |

Register `r0` selalu nol. Komentar diawali `#`. Label ditulis `nama:`.
