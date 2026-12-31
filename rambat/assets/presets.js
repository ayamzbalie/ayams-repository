// Codebase contoh. Setiap modul berisi deklarasi fungsi bahasa mini;
// rel antar modul lahir dari panggilan fungsi, bukan ditulis manual.
window.RAMBAT_PRESETS = [
  {
    id: "toko",
    label: "Toko",
    modules: [
      { name: "uang", source:
`fn bulat(nominal: int) -> int { return nominal }
fn formatRupiah(nominal: int) -> text { return "Rp" }` },
      { name: "harga", source:
`fn hargaDasar(jumlah: int) -> int { return jumlah }
fn pajak(total: int) -> int { return bulat(total) }` },
      { name: "keranjang", source:
`fn subtotal(jumlah: int) -> int { return hargaDasar(jumlah) }
fn totalBelanja(jumlah: int) -> int { return pajak(subtotal(jumlah)) }` },
      { name: "label", source:
`fn judul(teks: text) -> text { return teks }
fn labelHarga(nominal: int) -> text { return formatRupiah(nominal) }` },
      { name: "kasir", source:
`fn bayar(jumlah: int) -> int { return totalBelanja(jumlah) }
fn struk(jumlah: int) -> text { return labelHarga(bayar(jumlah)) }` },
      { name: "laporan", source:
`fn ringkasan(jumlah: int) -> text { return struk(jumlah) }
fn tokoBuka(jumlah: int) -> bool { return true }` },
    ],
    quickEdits: [
      { label: "Ubah badan hargaDasar", module: "harga",
        find: "fn hargaDasar(jumlah: int) -> int { return jumlah }",
        replace: "fn hargaDasar(jumlah: int) -> int { return 7 }" },
      { label: "Tambah parameter hargaDasar", module: "harga",
        find: "fn hargaDasar(jumlah: int)",
        replace: "fn hargaDasar(jumlah: int, diskon: int)" },
      { label: "Ganti tipe kembali pajak", module: "harga",
        find: "fn pajak(total: int) -> int",
        replace: "fn pajak(total: int) -> text" },
    ],
  },
  {
    id: "cuaca",
    label: "Cuaca",
    modules: [
      { name: "sensor", source:
`fn suhuMentah(id: int) -> int { return id }
fn kelembapan(id: int) -> int { return id }` },
      { name: "konversi", source:
`fn keCelsius(mentah: int) -> int { return mentah }
fn labelSuhu(mentah: int) -> text { return "C" }` },
      { name: "prakiraan", source:
`fn suhuBesok(id: int) -> int { return keCelsius(suhuMentah(id)) }
fn ringkas(id: int) -> text { return labelSuhu(suhuMentah(id)) }` },
      { name: "peringatan", source:
`fn panasEkstrem(id: int) -> bool { return true }
fn pesanPeringatan(id: int) -> text { return ringkas(id) }` },
      { name: "dasbor", source:
`fn tampilSuhu(id: int) -> text { return ringkas(id) }
fn tampilPeringatan(id: int) -> text { return pesanPeringatan(id) }` },
    ],
    quickEdits: [
      { label: "Ubah badan keCelsius", module: "konversi",
        find: "fn keCelsius(mentah: int) -> int { return mentah }",
        replace: "fn keCelsius(mentah: int) -> int { return 0 }" },
      { label: "Tambah parameter suhuMentah", module: "sensor",
        find: "fn suhuMentah(id: int)",
        replace: "fn suhuMentah(id: int, jam: int)" },
    ],
  },
  {
    id: "akun",
    label: "Akun",
    modules: [
      { name: "sandi", source:
`fn hashSandi(sandi: text) -> text { return sandi }
fn sandiKuat(sandi: text) -> bool { return true }` },
      { name: "sesi", source:
`fn buatToken(nama: text) -> text { return hashSandi(nama) }
fn sesiValid(token: text) -> bool { return true }` },
      { name: "profil", source:
`fn namaTampil(nama: text) -> text { return nama }
fn lencana(nama: text) -> text { return namaTampil(nama) }` },
      { name: "izin", source:
`fn bolehMasuk(token: text) -> bool { return sesiValid(token) }
fn bolehUbah(token: text) -> bool { return bolehMasuk(token) }` },
      { name: "halaman", source:
`fn kepalaHalaman(nama: text) -> text { return lencana(nama) }
fn gerbang(token: text) -> bool { return bolehUbah(token) }` },
      { name: "audit", source:
`fn catatMasuk(nama: text) -> text { return buatToken(nama) }` },
    ],
    quickEdits: [
      { label: "Ubah badan hashSandi", module: "sandi",
        find: "fn hashSandi(sandi: text) -> text { return sandi }",
        replace: "fn hashSandi(sandi: text) -> text { return \"x\" }" },
      { label: "Ganti tipe kembali sesiValid", module: "sesi",
        find: "fn sesiValid(token: text) -> bool",
        replace: "fn sesiValid(token: text) -> text" },
    ],
  },
];
