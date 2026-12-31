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
  }
];
