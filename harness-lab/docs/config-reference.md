# Referensi konfigurasi

Konfigurasi adalah objek JSON. Semua slider bernilai 0-100.

| Kunci | Arti |
| --- | --- |
| `preset` | Nama preset atau label kustom |
| `instruction` | Kualitas instruksi dan kriteria selesai |
| `hooks` | Kekuatan hook dan checks otomatis |
| `sandbox` | Kekuatan pembatasan sandbox |
| `memory` | Memori proyek yang selalu dimuat |
| `tools` | Kelengkapan perkakas dan MCP |
| `review` | Porsi review manusia |
| `token_budget_k` | Budget token per tugas dalam ribu (20-400) |
| `retry` | Retry maksimum per tugas (0-5) |
| `seed` | Seed simulasi deterministik |
| `trials` | Jumlah trial total (360, 900, 1800, atau 3600) |
| `network_access` | Izinkan akses jaringan |
| `auto_approve_tools` | Setujui pemanggilan perkakas otomatis |
| `verbose_tracing` | Tracing verbose untuk debugging |

Berkas contoh di folder `examples/` dapat dimuat lewat tombol Import config. Export JSON menghasilkan konfigurasi beserta hasil lengkap; berkas itu juga dapat diimpor kembali karena konfigurasi dibaca dari kunci `config`.
