"use strict";
window.SB = window.SB || {};

SB.presets = [
  {
    id: "teknologi",
    name: "Teknologi pekan ini",
    note: "18 item, ada liputan sindikasi",
    interests: "agent, mcp, keamanan",
    items: [
      {title:"Harness agent coding terbuka menambahkan dukungan protokol MCP",source:"Blog Teknik",url:"https://example.com/harness-mcp",summary:"Harness agent coding kini memuat perkakas lewat protokol MCP, sehingga server perkakas yang sama bisa dipakai banyak agent tanpa adaptor khusus.",tags:["agent","mcp","harness"],hoursAgo:3,engagement:1840},
      {title:"Harness agent coding terbuka menambahkan dukungan protokol MCP untuk perkakas",source:"Agregator Dev",url:"https://example.com/sindikasi/harness-mcp",summary:"Harness agent coding kini memuat perkakas lewat protokol MCP, sehingga server perkakas yang sama bisa dipakai banyak agent tanpa adaptor khusus.",tags:["agent","mcp"],hoursAgo:4,engagement:220},
      {title:"Server MCP lokal dibatasi izin per perkakas",source:"Forum Keamanan",url:"https://example.com/mcp-izin",summary:"Usulan pembatasan izin membuat server MCP lokal hanya boleh membaca folder yang disetujui pengguna, bukan seluruh sistem berkas.",tags:["mcp","keamanan"],hoursAgo:7,engagement:640},
      {title:"Evaluasi agent coding kini mengukur biaya token per tugas selesai",source:"Jurnal Rekayasa",url:"https://example.com/eval-agent",summary:"Benchmark agent coding mulai melaporkan biaya token dan waktu dinding, bukan hanya tingkat keberhasilan, agar perbandingan harness lebih adil.",tags:["agent","evaluasi"],hoursAgo:11,engagement:980},
      {title:"Pemindai skill agent menemukan instruksi tersembunyi di berkas markdown",source:"Blog Keamanan",url:"https://example.com/pindai-skill",summary:"Pemindai statis menandai instruksi tersembunyi dan permintaan izin berlebihan pada skill agent sebelum skill dipasang.",tags:["keamanan","agent","scanner"],hoursAgo:9,engagement:1210},
      {title:"Pemindai skill agent menemukan instruksi tersembunyi di berkas markdown",source:"Sindikasi Keamanan",url:"https://example.com/sindikasi/pindai-skill",summary:"Pemindai statis menandai instruksi tersembunyi dan permintaan izin berlebihan pada skill agent sebelum skill dipasang.",tags:["keamanan","scanner"],hoursAgo:10,engagement:150},
      {title:"Runtime WebAssembly di browser memangkas waktu mulai aplikasi",source:"Catatan Platform",url:"https://example.com/wasm-cepat",summary:"Kompilasi bertingkat dan cache modul membuat aplikasi WebAssembly di browser mulai lebih cepat pada kunjungan berikutnya.",tags:["wasm","browser","runtime"],hoursAgo:16,engagement:760},
      {title:"Bahasa sistem baru mengompilasi ke WebAssembly tanpa runtime besar",source:"Forum Bahasa",url:"https://example.com/bahasa-wasm",summary:"Bahasa sistem eksperimental menargetkan WebAssembly dengan biner kecil dan tanpa pengumpul sampah, cocok untuk perkakas browser.",tags:["wasm","bahasa"],hoursAgo:26,engagement:430},
      {title:"Database vektor lokal untuk pencarian dokumen pribadi",source:"Blog Data",url:"https://example.com/vektor-lokal",summary:"Indeks embedding lokal memungkinkan pencarian semantik atas dokumen PDF pribadi tanpa mengirim isi dokumen ke server.",tags:["rag","database","dokumen"],hoursAgo:14,engagement:890},
      {title:"Parser dokumen mengubah PDF menjadi markdown terstruktur",source:"Rilis Terbuka",url:"https://example.com/parser-pdf",summary:"Parser dokumen terbuka mengenali tabel dan urutan baca PDF lalu mengeluarkannya sebagai markdown siap diindeks untuk RAG.",tags:["pdf","markdown","dokumen"],hoursAgo:20,engagement:1320},
      {title:"Model bahasa kecil berjalan penuh di laptop untuk ringkasan",source:"Blog Riset",url:"https://example.com/model-kecil",summary:"Model bahasa terkuantisasi merangkum dokumen panjang di laptop biasa dengan latensi yang masih nyaman untuk pemakaian harian.",tags:["model","llm","lokal"],hoursAgo:30,engagement:2100},
      {title:"Kuantisasi bobot model memangkas memori tanpa kehilangan banyak akurasi",source:"Jurnal Riset",url:"https://example.com/kuantisasi",summary:"Skema kuantisasi baru mempertahankan akurasi model bahasa sambil memangkas kebutuhan memori hampir separuh.",tags:["model","kuantisasi"],hoursAgo:44,engagement:540},
      {title:"Penjadwal armada agent membagi tugas menurut kuota langganan",source:"Blog Teknik",url:"https://example.com/armada-agent",summary:"Penjadwal membagi antrean tugas coding ke beberapa langganan agent dan memindahkan tugas saat kuota satu bot habis.",tags:["agent","penjadwalan"],hoursAgo:18,engagement:670},
      {title:"Tinjauan kode otomatis menggabungkan aturan deterministik dan agent",source:"Rilis Terbuka",url:"https://example.com/review-kode",summary:"Perkakas tinjauan kode memilih berkas dan aturan secara deterministik, lalu agent membaca konteks untuk komentar yang presisi per baris.",tags:["agent","review","ci"],hoursAgo:22,engagement:1510},
      {title:"Browser tanpa kepala dari nol untuk otomasi agent",source:"Forum Dev",url:"https://example.com/browser-agent",summary:"Browser headless ringkas menyediakan tangkapan layar, markdown halaman, dan antarmuka MCP dalam satu biner untuk agent.",tags:["browser","agent","mcp"],hoursAgo:28,engagement:990},
      {title:"Radar berita pribadi menyaring duplikat dari banyak sumber",source:"Blog Produk",url:"https://example.com/radar-berita",summary:"Radar berita pribadi mengumpulkan RSS dan forum, membuang liputan duplikat, lalu menyusun briefing harian dua bahasa.",tags:["rss","briefing","data"],hoursAgo:5,engagement:1760},
      {title:"Kerentanan rantai pasok ditemukan pada paket build populer",source:"Peringatan Keamanan",url:"https://example.com/rantai-pasok",summary:"Paket build populer menyisipkan skrip pasca-instal yang tidak terdokumentasi; pemelihara menyarankan audit kunci dependensi.",tags:["keamanan","kerentanan"],hoursAgo:13,engagement:2300},
      {title:"Komponen UI tanpa kerangka kerja kembali diminati",source:"Catatan Web",url:"https://example.com/ui-tanpa-framework",summary:"Komponen web bawaan browser dan CSS modern membuat sebagian tim melepas kerangka kerja untuk halaman yang sederhana.",tags:["web","ui","css"],hoursAgo:52,engagement:380}
    ]
  },
  {
    id: "riset",
    name: "Riset dan makalah",
    note: "10 item, topik lebih sempit",
    interests: "embedding, evaluasi, distribusi",
    items: [
      {title:"Embedding dokumen panjang dengan jendela geser bertingkat",source:"Arsip Makalah",url:"https://example.com/embedding-panjang",summary:"Jendela geser bertingkat mempertahankan konteks dokumen panjang untuk pencarian semantik tanpa memotong makna antarparagraf.",tags:["embedding","dokumen"],hoursAgo:8,engagement:410},
      {title:"Evaluasi sistem RAG memisahkan kesalahan ambil dan kesalahan jawab",source:"Lokakarya IR",url:"https://example.com/eval-rag",summary:"Kerangka evaluasi baru memisahkan kegagalan pengambilan dokumen dari kegagalan penyusunan jawaban pada sistem RAG.",tags:["rag","evaluasi"],hoursAgo:15,engagement:620},
      {title:"Uji statistik distribusi latensi untuk gerbang kualitas CI",source:"Jurnal Rekayasa",url:"https://example.com/latensi-ci",summary:"Membandingkan distribusi latensi, bukan rata-rata saja, membuat gerbang kualitas performa di CI lebih peka terhadap regresi ekor.",tags:["distribusi","ci","latensi"],hoursAgo:19,engagement:350},
      {title:"Simulasi Monte Carlo memperkirakan biaya harness agent",source:"Blog Riset",url:"https://example.com/monte-carlo-agent",summary:"Simulasi Monte Carlo atas konfigurasi harness memperkirakan tingkat keberhasilan, biaya token, dan risiko sebelum agent dijalankan.",tags:["agent","simulasi","evaluasi"],hoursAgo:24,engagement:780},
      {title:"Deduplikasi korpus pelatihan dengan sidik jari lokalitas",source:"Arsip Makalah",url:"https://example.com/dedup-korpus",summary:"Sidik jari sensitif lokalitas membuang dokumen nyaris sama dari korpus pelatihan dalam waktu hampir linear.",tags:["data","dedup","korpus"],hoursAgo:33,engagement:290},
      {title:"Pengelompokan topik berita dengan vektor TF-IDF yang dapat dijelaskan",source:"Lokakarya IR",url:"https://example.com/klaster-tfidf",summary:"Klaster TF-IDF tetap kompetitif untuk pengelompokan berita dan istilah kuncinya mudah diaudit dibanding embedding buram.",tags:["tfidf","klaster","berita"],hoursAgo:40,engagement:260},
      {title:"Model robot belajar dari simulasi tanpa demonstrasi manusia",source:"Blog Robotika",url:"https://example.com/robot-simulasi",summary:"Agen robot dilatih murni dengan pembelajaran penguatan di simulasi dan diuji pada tugas manipulasi yang belum pernah dilihat.",tags:["robot","simulasi","rl"],hoursAgo:12,engagement:1640},
      {title:"Perencanaan gerak robot dengan model dunia kecil",source:"Jurnal Robotika",url:"https://example.com/model-dunia",summary:"Model dunia kecil membantu robot merencanakan urutan gerak sebelum menyentuh benda sungguhan.",tags:["robot","perencanaan"],hoursAgo:47,engagement:520},
      {title:"Transkripsi ucapan multibahasa dengan dekoder lebih ramping",source:"Blog Riset",url:"https://example.com/transkripsi",summary:"Memangkas lapisan dekoder mempercepat transkripsi ucapan beberapa kali dengan penurunan akurasi yang kecil.",tags:["ucapan","model"],hoursAgo:21,engagement:930},
      {title:"Penyelarasan transkrip dan teks acuan untuk skor kesalahan kata",source:"Catatan Platform",url:"https://example.com/skor-kata",summary:"Penyelarasan Levenshtein menunjukkan kata mana yang salah dikenali, bukan hanya skor kesalahan kata keseluruhan.",tags:["ucapan","evaluasi"],hoursAgo:36,engagement:310}
    ]
  },
  {
    id: "produk",
    name: "Rilis produk",
    note: "8 item, campuran kategori",
    interests: "rilis, browser, lokal",
    items: [
      {title:"Editor markdown lokal menambahkan pencarian semantik",source:"Catatan Rilis",url:"https://example.com/editor-lokal",summary:"Editor markdown lokal kini mengindeks catatan dengan embedding di perangkat dan tetap bekerja tanpa jaringan.",tags:["markdown","lokal","rilis"],hoursAgo:6,engagement:720},
      {title:"Pengelola foto swahost menambahkan pengenalan wajah di perangkat",source:"Blog Produk",url:"https://example.com/foto-swahost",summary:"Pengelola foto swahost mengelompokkan wajah secara lokal sehingga foto keluarga tidak perlu diunggah.",tags:["foto","lokal","rilis"],hoursAgo:17,engagement:1180},
      {title:"Klien surel ringan membuka kotak masuk besar dalam sekejap",source:"Forum Dev",url:"https://example.com/surel-ringan",summary:"Klien surel baru mengindeks puluhan ribu pesan secara lokal dan membuka kotak masuk tanpa menunggu server.",tags:["surel","rilis"],hoursAgo:25,engagement:640},
      {title:"Peramban berkas terminal menambahkan pratinjau gambar",source:"Rilis Terbuka",url:"https://example.com/berkas-terminal",summary:"Pengelola berkas di terminal kini menampilkan pratinjau gambar dan markdown tanpa meninggalkan keyboard.",tags:["terminal","rilis"],hoursAgo:38,engagement:450},
      {title:"Platform kursus terbuka menambahkan latihan pemrograman di browser",source:"Blog Pendidikan",url:"https://example.com/latihan-browser",summary:"Latihan algoritma berjalan penuh di browser dengan umpan balik langsung dan petunjuk bertahap.",tags:["browser","pendidikan"],hoursAgo:29,engagement:560},
      {title:"Papan tugas lokal menyinkronkan lewat berkas terenkripsi",source:"Catatan Rilis",url:"https://example.com/tugas-lokal",summary:"Papan tugas tanpa akun menyinkronkan antarperangkat lewat berkas terenkripsi yang dibawa pengguna sendiri.",tags:["lokal","enkripsi"],hoursAgo:49,engagement:390},
      {title:"Pembaca RSS menambahkan ringkasan klaster topik",source:"Blog Produk",url:"https://example.com/rss-klaster",summary:"Pembaca RSS mengelompokkan artikel yang membahas peristiwa sama dan menampilkan satu wakil per topik.",tags:["rss","klaster","rilis"],hoursAgo:9,engagement:860},
      {title:"Pembaca RSS menambahkan ringkasan klaster topik",source:"Sindikasi Produk",url:"https://example.com/sindikasi/rss-klaster",summary:"Pembaca RSS mengelompokkan artikel yang membahas peristiwa sama dan menampilkan satu wakil per topik.",tags:["rss","klaster"],hoursAgo:10,engagement:120}
    ]
  }
];

SB.sampleLines = [
  "Harness agent baru mendukung MCP | Blog Teknik | https://example.com/a | Server perkakas yang sama dipakai banyak agent",
  "Pemindai skill menemukan instruksi tersembunyi | Blog Keamanan | https://example.com/b | Audit skill sebelum dipasang",
  "Parser PDF menjadi markdown terstruktur | Rilis Terbuka | https://example.com/c | Tabel dan urutan baca dikenali otomatis",
  "Radar berita pribadi menyaring duplikat | Blog Produk | https://example.com/d | Briefing harian dari RSS dan forum"
].join("\n");
