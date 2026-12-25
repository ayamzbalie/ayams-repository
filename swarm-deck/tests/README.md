# Pengujian SwarmDeck

Inti penjadwalan ditulis dalam Go, jadi pengujiannya memakai `go test` biasa:

```bash
cd swarm-deck/src
go test ./...
go vet ./...
```

Cakupan saat ini:

- `score_test.go` — kecocokan tier terhadap jenis tugas, estimasi durasi/kuota, bobot strategi.
- `schedule_test.go` — semua tugas selesai, dependensi dihormati, bot offline tidak menerima
  tugas, hasil deterministik untuk seed yang sama.
- `quota_test.go` — kuota habis menyisakan tugas tanpa bot, kuota tidak pernah negatif,
  dependensi melingkar dilaporkan.
- `failover_test.go` — kegagalan tercatat sebagai retry dan dialihkan, failure rate nol
  tidak menghasilkan retry, skor efisiensi selalu dalam 0–100.

Setelah mengubah inti, bangun ulang WebAssembly dengan `../build.sh` dari folder proyek.
