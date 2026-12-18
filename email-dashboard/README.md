# Email — Dashboard Multi-Gmail

Web pribadi untuk mengelola banyak akun Gmail dalam satu inbox.
Akun yang terhubung tersimpan permanen di Cloudflare D1 (refresh token
terenkripsi AES-256-GCM), jadi tetap ada walau ganti HP/browser atau
cookie hilang. Dashboard dilindungi satu password pribadi.

## Cara pakai

1. Buka webnya, masuk dengan password dashboard.
2. Klik **Hubungkan Gmail**, pilih akun Google, izinkan.
3. Ulangi untuk akun Gmail lain. Semua akun tersimpan otomatis.
4. Klik akun di sidebar untuk filter, atau **Semua akun** untuk inbox gabungan.
5. Ikon silang di akun = putuskan dan hapus akun itu dari penyimpanan.

## Setup Cloudflare

1. Daftar di https://dash.cloudflare.com (cukup email).
2. **Workers & Pages → Create → Pages → Connect to Git**, pilih repo ini.
   Build command kosongkan, output directory isi folder proyek ini
   (`email-dashboard`) bila repo-nya repo induk.
   Alternatif: **Upload assets** untuk direct upload folder ini.
3. Buat database: **Workers & Pages → D1 → Create database**,
   nama misalnya `email-dashboard`. Salin **Database ID**-nya.
4. Jalankan isi `schema.sql` di tab **Console** database D1 tersebut.
5. Di proyek Pages: **Settings → Functions → D1 database bindings**,
   tambah binding nama `DB` menunjuk database tadi.
   (Atau isi `database_id` di `wrangler.toml` bila deploy lewat Wrangler.)
6. Di **Settings → Environment variables** (Production), isi:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `ENCRYPTION_KEY` — string acak panjang, jangan diganti setelah akun tersimpan
   - `APP_URL` — alamat webnya, contoh `https://email-dashboard.pages.dev`
   - `DASHBOARD_PASSWORD` — password login dashboard pilihan sendiri
7. Deploy ulang setelah env dan binding diisi.

## Setup Google Cloud (OAuth)

1. Buka https://console.cloud.google.com, buat project baru.
2. **APIs & Services → Library**, aktifkan **Gmail API**.
3. **OAuth consent screen**: pilih **External**, isi nama aplikasi dan email.
   Tambahkan semua alamat Gmail yang akan dihubungkan sebagai **Test users**.
4. **Credentials → Create credentials → OAuth client ID → Web application**.
5. **Authorized redirect URI** isi persis: `APP_URL + /api/callback`
   contoh `https://email-dashboard.pages.dev/api/callback`
6. Salin Client ID dan Client Secret ke env Cloudflare di atas.

## Batas yang jujur

- Mode testing Google: maks 100 test user, ada layar peringatan saat
  menghubungkan akun, dan refresh token bisa kedaluwarsa sekitar 7 hari
  sehingga akun kadang perlu dihubungkan ulang. Untuk pemakaian pribadi
  ini cukup; membuka untuk publik butuh verifikasi Google karena scope
  Gmail termasuk sensitif.
- Akses Gmail **read-only**: bisa membaca dan mencari, belum bisa
  mengirim, menghapus, atau mengunduh lampiran.
- Keamanan bertumpu pada `DASHBOARD_PASSWORD` dan `ENCRYPTION_KEY`.
  Pakai password yang kuat dan jangan bagikan keduanya. Mengganti
  `ENCRYPTION_KEY` membuat token tersimpan tidak terbaca.
- Gratisan Cloudflare Pages + D1 sangat cukup untuk pemakaian pribadi.
