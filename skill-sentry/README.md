# SkillSentry

Scanner keamanan statis untuk file `SKILL.md`, instruksi agent, konfigurasi MCP, dan script pendamping. Tempel atau unggah konten, lalu SkillSentry memberi skor risiko, putusan, temuan per baris, dan cakupan izin yang terdeteksi.

Pemindaian berjalan sepenuhnya lokal di browser. Konten yang diperiksa tidak dikirim ke server mana pun, dan riwayat lokal hanya menyimpan nama, waktu, skor, putusan, dan jumlah temuan — bukan isi konten.

## Cara memakai

1. Buka halaman SkillSentry.
2. Tempel isi berkas, unggah berkas teks, seret berkas ke kotak masukan, atau pilih salah satu contoh.
3. Atur kategori aturan yang aktif bila perlu.
4. Klik **Pindai sekarang**, lalu tinjau temuan dan pratinjau bernomor baris.
5. Unduh laporan Markdown/JSON atau salin ringkasannya untuk dibagikan ke peninjau lain.

## Teknologi

Logika inti ditulis dalam Rust murni tanpa crate eksternal, dikompilasi ke WebAssembly mentah (`skill_sentry.wasm`). JavaScript hanya menangani antarmuka, ekspor laporan, dan riwayat lokal.

## Batasan

SkillSentry memeriksa pola teks secara statis. Hasilnya membantu peninjauan awal sebelum memasang skill dari sumber yang belum dikenal, dan bukan pengganti audit keamanan menyeluruh, peninjauan kode manual, atau menjalankan skill di lingkungan terisolasi.
