# VICE AYAM 3D — Arah Desain UI (v3.0)

## Gagasan

**Papan penunjuk jalan kota pesisir.** Antarmuka diperlakukan seperti rambu dan papan nama di kota pantai: bidang datar, huruf tebal, tepi tegas, bayangan keras yang jatuh ke satu arah. Dunia 3D tetap jadi gambar utama; UI hanya menempel di tepinya seperti stiker rambu, bukan lapisan kaca di atasnya.

## Palet

| Nama | Hex | Pemakaian |
|---|---|---|
| Tinta teal gelap | `#0d2b33` | Panel gelap, teks di atas kertas, garis tepi, bayangan |
| Kertas krem | `#f4ecd8` | Panel terang, teks di atas tinta, ring minimap |
| Merah karang | `#d9481c` | Aksen utama: tombol utama, HP, nama pembicara, knob joystick, tombol tembak |
| Kuning marka | `#f0b429` | Aksen kecil: angka 3D, bintang polisi, prompt interaksi, penanda misi |
| Hijau daun | `#2e7d5b` | Uang dan nilai positif (harga naik, item dimiliki) |
| Langit pucat | `#bfe3ea` | Armor, nama senjata, teks sekunder di atas tinta |

Warna di luar tabel hanya turunan transparansi tinta/kertas dan satu krem lebih terang (`#fffaf0`) untuk baris item toko. Tidak ada gradien, tidak ada blur kaca, tidak ada bayangan lembut menyebar.

## Bentuk

- Panel datar solid tinta atau kertas, radius sudut 2–4px, border 2px.
- Bayangan keras offset: `4px 4px 0` untuk panel kecil, `6px 6px 0` untuk panel besar, selalu warna tinta transparan.
- Tombol bergeser mendekati bayangannya saat ditekan (`translate(2px,2px)`, bayangan hilang) dan menjauh saat diarahkan kursor. Tidak ada pembesaran skala.
- Lingkaran hanya untuk hal yang memang melingkar: minimap, roda senjata, joystick, tombol sentuh.

## Tipografi

- Judul dan angka besar: Arial Black miring (logo, uang, kecepatan, judul panel).
- Logo tiga warna datar: VICE krem, AYAM merah karang, 3D kuning marka, semuanya dengan garis tepi tinta lewat tumpukan `text-shadow`. Bukan teks gradien.
- Teks antarmuka: Segoe UI / system-ui. Jam dan harga saham memakai monospace.
- Nama distrik dan WASTED/BUSTED: Georgia miring, WASTED dengan spasi huruf lebar di atas tinta transparan datar.

## Tata Letak

- **Menu** asimetris di kiri bawah seperti papan nama jalan; sisi kanan dibiarkan memperlihatkan kota. Tombol daftar vertikal rata kiri selebar 300px: MULAI (karang), LANJUTKAN, CARA MAIN (kertas).
- **Loading** rata kiri bawah di atas tinta datar, strip tiga warna (karang–marka–daun) sebagai satu-satunya ornamen, bar karang di rel kertas.
- **HUD**: minimap lingkaran kiri atas dengan label jam di bawahnya, bar HP/ARMOR berlabel teks di strip tinta bawah minimap. Uang, bintang, dan kotak senjata bertumpuk di kanan atas. Objective strip tinta di tengah atas. Dialog panel kertas di tengah bawah, nama pembicara merah karang. Toast strip tinta, prompt interaksi kuning marka. Speedo angka besar krem bergaris tinta di kanan bawah.
- **Panel** (jeda, toko, lemari, kode simpanan, telepon, peta): kertas, judul tinta miring, tombol tutup kotak karang. Latar peredup tinta transparan datar tanpa blur.
- **Sentuh**: joystick ring krem transparan dengan knob karang datar; tombol aksi lingkaran tinta transparan bertepi krem dengan label teks pendek (LARI, REM, NITRO, SENJATA) atau simbol geometris. Tombol utama 72px, sekunder 54px, kecil 44px di kanan atas di bawah kotak senjata. Speedo dan banner distrik naik ke atas cluster aksi pada perangkat sentuh.

## Aturan Copy

- Bahasa Indonesia yang wajar, kalimat utuh, spesifik tentang isi permainan.
- Tanpa ikon bergambar di antarmuka, termasuk favicon (huruf V karang di atas tinta dengan titik marka), ikon vital (diganti label HP/ARMOR), dan tombol sentuh (label teks).
- Tanpa kata seru berulang, tanpa sapaan slang, tanpa label kecil di atas judul, tanpa slogan klise.
- Tombol memakai kata kerja polos: MULAI, LANJUTKAN, CARA MAIN, SIMPAN, EKSPOR / SALIN.
- Penanda versi selalu `v3.0`; footer menu berbunyi `VICE AYAM 3D · v3.0`.

Catatan: sebagian teks masih ditulis dari JavaScript (judul toko, toast, ikon roda senjata, label tombol suara). Membersihkannya memerlukan perubahan di `js/`, di luar cakupan perombakan UI ini.

## Responsif

- **Desktop (≥1024px)**: minimap 176px, objective di tengah atas dengan lebar maksimum yang menyisakan ruang untuk minimap dan kolom kanan.
- **Ponsel portrait (360/390/430px)**: minimap 96px, uang dan senjata tetap kanan atas, objective menjadi strip selebar layar di bawah baris atas, tombol kecil sentuh di bawahnya. Dialog, toast, dan prompt berada di atas area joystick dan cluster aksi; speedo di atas cluster kanan.
- **Landscape pendek (tinggi ≤480px)**: menu tombol menjadi satu baris, minimap 96px, joystick dan tombol aksi mengecil, dialog menyempit di tengah bawah.
- Semua tepi menghormati `safe-area-inset`. Tidak ada elemen yang boleh meluber keluar layar pada lebar 360px.

## Kompatibilitas

Semua `id` dan `class` yang dipakai JavaScript dipertahankan, termasuk nama lama `glass-panel` dan `btn-neon` yang kini bergaya datar, serta class dinamis `show`, `active`, `low`, `hot`, `negative`, `star-on`, `selected`, `locked`, `owned`, `stock-up`, `stock-down`, `swatch`, dan `dot.*` pada legenda peta.
