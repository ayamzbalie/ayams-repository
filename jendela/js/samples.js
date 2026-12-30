/* Contoh halaman yang siap dibedah. Semuanya HTML biasa: gaya di <style>,
   struktur semantik, tautan, gambar, dan formulir. */
window.JENDELA_SAMPLES = [
  {
    id: "kopi",
    tab: "Kedai Kopi",
    html: `<!doctype html>
<html lang="id">
<head>
<title>Seduh Pagi — Kedai Kopi</title>
<style>
  .kepala { background:#2b1d12; color:#f5ead9; padding:22px; }
  .kepala h1 { font-size:38px; margin:4px; }
  .menu a { color:#e8c98a; }
  .kartu { background:#faf3e7; border:1px solid #d9c39a; padding:16px; margin:12px; }
  .harga { color:#8a4b12; font-weight:bold; font-size:20px; }
  .tombol { display:inline-block; background:#8a4b12; color:#ffffff; padding:10px; text-decoration:none; }
  .kaki { color:#6b6860; font-size:13px; text-align:center; padding:14px; }
</style>
</head>
<body>
<header class="kepala">
  <nav class="menu">
    <a href="#menu">Menu</a> · <a href="#cerita">Cerita</a> · <a href="#lokasi">Lokasi</a>
  </nav>
  <h1>Seduh Pagi</h1>
  <p>Kopi tubruk dan roti bakar, diseduh sejak pukul lima pagi.</p>
</header>
<main>
  <section class="kartu" id="menu">
    <h2>Menu andalan</h2>
    <ul>
      <li>Kopi tubruk robusta — <span class="harga">Rp12.000</span></li>
      <li>Es kopi susu gula aren — <span class="harga">Rp18.000</span></li>
      <li>Roti bakar srikaya — <span class="harga">Rp15.000</span></li>
    </ul>
    <p><a class="tombol" href="#pesan">Pesan sekarang</a></p>
  </section>
  <section class="kartu" id="cerita">
    <h2>Cerita kami</h2>
    <p>Kedai ini mulai dari gerobak di depan stasiun pada 2016. Biji kopi
    datang dari petani di Temanggung dan Gayo, disangrai dua kali seminggu
    supaya aromanya tidak sempat pergi jauh.</p>
    <img src="kedai.jpg" alt="Suasana kedai di pagi hari" width="420" height="200">
  </section>
</main>
<footer class="kaki" id="lokasi">
  <p>Jl. Kenanga No. 8 · Buka 05.00–22.00 · <a href="mailto:halo@example.com">halo@example.com</a></p>
</footer>
</body>
</html>`
  },
  {
    id: "artikel",
    tab: "Artikel",
    html: `<!doctype html>
<html lang="id">
<head>
<title>Kenapa Halaman Web Terasa Berat</title>
<style>
  article { padding:18px; }
  .ringkas { font-size:19px; color:#3d3a33; }
  blockquote { background:#eef2e4; padding:14px; }
  .meta { color:#6b6860; font-size:13px; }
  code { background:#f0eee6; }
</style>
</head>
<body>
<article>
  <p class="meta">Teknologi · 6 menit baca · 30 Desember 2026</p>
  <h1>Kenapa Halaman Web Terasa Berat</h1>
  <p class="ringkas">Satu halaman rata-rata kini membawa lebih dari dua
  megabita JavaScript. Sebagian besar tidak pernah dijalankan.</p>
  <h2>Yang sebenarnya terjadi</h2>
  <p>Peramban mengunduh, mem-parse, lalu menjalankan skrip sebelum halaman
  bisa disentuh. Di ponsel kelas menengah, tahap parse saja bisa memakan
  ratusan milidetik untuk bundel yang besar.</p>
  <blockquote>
    <p>Performa bukan fitur tambahan. Ia adalah fitur pertama yang
    dirasakan, bahkan sebelum isi halaman terbaca.</p>
  </blockquote>
  <h2>Tiga perbaikan yang murah</h2>
  <ol>
    <li>Kirim HTML yang sudah berisi, bukan cangkang kosong.</li>
    <li>Tunda skrip yang tidak dibutuhkan untuk layar pertama.</li>
    <li>Kompres gambar dan sebutkan ukurannya dengan <code>width</code>
    dan <code>height</code> supaya layout tidak melompat.</li>
  </ol>
  <p>Bacaan lanjut: <a href="https://example.com/kinerja">panduan kinerja web</a>
  dan <a href="https://example.com/anggaran">anggaran performa tim</a>.</p>
  <img src="grafik.png" width="520" height="220">
</article>
</body>
</html>`
  },
  {
    id: "daftar",
    tab: "Formulir & Tabel",
    html: `<!doctype html>
<html lang="id">
<head>
<title>Pendaftaran Kelas Memasak</title>
<style>
  .bungkus { padding:18px; }
  .baris { margin:10px; }
  th { background:#1a1a18; color:#ffffff; }
  td { border:1px solid #d4d0c4; }
  .kirim { background:#1d4ed8; color:#ffffff; padding:10px; }
</style>
</head>
<body>
<main class="bungkus">
  <h1>Kelas Memasak Akhir Pekan</h1>
  <p>Empat pertemuan, dua belas peserta per kelas. Bahan disediakan.</p>
  <table>
    <tr><th>Hari</th><th>Materi</th><th>Sisa kursi</th></tr>
    <tr><td>Sabtu</td><td>Dasar pisau dan kaldu</td><td>3</td></tr>
    <tr><td>Minggu</td><td>Roti dan fermentasi</td><td>7</td></tr>
  </table>
  <form action="/daftar" method="post">
    <p class="baris"><label for="nama">Nama lengkap</label><br>
      <input id="nama" type="text" width="280"></p>
    <p class="baris"><label for="sure">Surel</label><br>
      <input id="sure" type="email" width="280"></p>
    <p class="baris"><label for="kelas">Pilih kelas</label><br>
      <select id="kelas" width="280"><option>Sabtu</option><option>Minggu</option></select></p>
    <p class="baris"><input type="checkbox" id="setuju">
      <label for="setuju">Saya bersedia dihubungi lewat surel</label></p>
    <p><button class="kirim" type="submit">Kirim pendaftaran</button></p>
  </form>
</main>
</body>
</html>`
  }
];
