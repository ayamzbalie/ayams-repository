package core

import "testing"

func sample() []ModuleInput {
	return []ModuleInput{
		{Name: "harga", Source: "fn hargaDasar(jumlah: int) -> int { return jumlah }\nfn pajak(total: int) -> int { return total }"},
		{Name: "keranjang", Source: "fn subtotal(jumlah: int) -> int { return hargaDasar(jumlah) }"},
		{Name: "kasir", Source: "fn bayar(jumlah: int) -> int { return pajak(subtotal(jumlah)) }"},
		{Name: "label", Source: "fn judul(teks: text) -> text { return teks }"},
	}
}

func TestFirstCheckRechecksEverything(t *testing.T) {
	r := NewEngine().Check(sample())
	if r.Rechecked != 4 || r.Cached != 0 {
		t.Fatalf("cek pertama harus memeriksa 4 modul, dapat %d/%d", r.Rechecked, r.Cached)
	}
	if r.Errors != 0 {
		t.Fatalf("contoh bersih tidak boleh ada error, dapat %d", r.Errors)
	}
}

func TestSecondCheckUsesCache(t *testing.T) {
	e := NewEngine()
	e.Check(sample())
	r := e.Check(sample())
	if r.Rechecked != 0 || r.Cached != 4 || r.SavedPct != 100 {
		t.Fatalf("cek kedua harus 100%% cache, dapat recheck=%d cached=%d", r.Rechecked, r.Cached)
	}
}

func TestBodyOnlyEditDoesNotInvalidateDependents(t *testing.T) {
	e := NewEngine()
	e.Check(sample())
	mods := sample()
	mods[0].Source = "fn hargaDasar(jumlah: int) -> int { return 7 }\nfn pajak(total: int) -> int { return total }"
	r := e.Check(mods)
	if r.Rechecked != 1 {
		t.Fatalf("edit badan saja harus memeriksa 1 modul, dapat %d (%v)", r.Rechecked, r.Wave)
	}
}

func TestSignatureEditPropagatesTransitively(t *testing.T) {
	e := NewEngine()
	e.Check(sample())
	mods := sample()
	mods[0].Source = "fn hargaDasar(jumlah: int, diskon: int) -> int { return jumlah }\nfn pajak(total: int) -> int { return total }"
	r := e.Check(mods)
	// harga berubah tanda tangan -> keranjang dan kasir ikut; label tidak.
	if r.Rechecked != 3 {
		t.Fatalf("edit tanda tangan harus merambat ke 3 modul, dapat %d (%v)", r.Rechecked, r.Wave)
	}
	if r.Errors == 0 {
		t.Fatal("panggilan lama dengan argumen kurang harus jadi diagnostik")
	}
}

func TestTypeMismatchIsReported(t *testing.T) {
	e := NewEngine()
	r := e.Check([]ModuleInput{
		{Name: "a", Source: "fn sapa(nama: text) -> text { return nama }"},
		{Name: "b", Source: "fn rusak(n: int) -> text { return sapa(n) }"},
	})
	if r.Errors != 1 {
		t.Fatalf("harap 1 error tipe, dapat %d", r.Errors)
	}
}

func TestUnknownFunctionAndDuplicate(t *testing.T) {
	r := NewEngine().Check([]ModuleInput{
		{Name: "a", Source: "fn sama(x: int) -> int { return x }"},
		{Name: "b", Source: "fn sama(x: int) -> int { return hilang(x) }"},
	})
	if r.Errors < 2 {
		t.Fatalf("harap error duplikat + fungsi hilang, dapat %d", r.Errors)
	}
}

func TestResetForcesFullCheck(t *testing.T) {
	e := NewEngine()
	e.Check(sample())
	e.Reset()
	r := e.Check(sample())
	if r.Rechecked != 4 {
		t.Fatalf("setelah reset semua diperiksa ulang, dapat %d", r.Rechecked)
	}
}
