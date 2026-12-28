# Panduan pemakaian

## Format umpan

### JSON

Daftar objek. Hanya `title` yang wajib; kolom lain memperbaiki skor dan
tampilan.

```json
[
  {
    "title": "Judul item",
    "source": "Nama sumber",
    "url": "https://example.com/item",
    "summary": "Ringkasan satu-dua kalimat.",
    "tags": ["agent", "mcp"],
    "hoursAgo": 4,
    "engagement": 850
  }
]
```

### RSS atau Atom

Tempel atau unggah XML umpan. Elemen `item`/`entry` dibaca judul, tautan, dan
ringkasannya. Umur dan keterlibatan tidak tersedia dari RSS, jadi item diberi
nilai tengah; tambahkan kata kunci minat agar urutan tetap bermakna.

### Baris teks

Satu item per baris, kolom dipisah tanda pipa. Kolom belakang boleh kosong.

```text
Judul item | Nama sumber | https://example.com/item | Ringkasan singkat
```

Maksimal 200 item diproses dalam sekali pindai.

## Menala radar

- **Kata kunci minat** adalah pengungkit terbesar. Isi dengan istilah yang
  benar-benar ingin diangkat, misalnya `agent, mcp, keamanan`.
- **Ambang kemiripan topik** rendah (0,10-0,25) cocok untuk briefing ringkas
  dengan sedikit topik besar. Nilai tinggi (0,45-0,70) memecah liputan
  menjadi banyak topik sempit untuk penelusuran mendalam.
- **Jarak duplikat SimHash** 0 hanya membuang salinan persis. Nilai 4-8
  menangkap sindikasi. Di atas 12, liputan berbeda mulai ikut tersisih.
- Gunakan saringan kategori dan pencarian untuk membaca hasil tanpa mengubah
  pengelompokan.

## Membaca hasil

Kartu ringkasan menunjukkan berapa item masuk, berapa topik terbentuk, berapa
duplikat disisihkan, dan perkiraan menit baca sebelum dan sesudah. Tabel
kotak masuk memperlihatkan sidik jari tiap item beserta statusnya, sehingga
keputusan deduplikasi bisa diaudit. Briefing markdown dapat disalin ke
catatan atau diunduh sebagai berkas `.md`.
