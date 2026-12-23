# Keluaran SDK

## TypeScript

Satu berkas `.ts` berisi:

- `ApiError` dengan `status` dan `body` hasil parse;
- satu `interface` per schema komponen (enum menjadi union literal);
- satu interface `<Operasi>Params` per operasi berparameter;
- kelas klien dengan method `async` per operasi, bertipe penuh untuk
  parameter, badan permintaan, dan nilai balikan;
- opsi `baseUrl`, `token`, `headers`, dan `fetchFn` (berguna untuk pengujian);
- contoh pemakaian di akhir berkas.

Parameter opsional semua membuat argumen `params` boleh dihilangkan.
Path parameter selalu di-`encodeURIComponent`.

## Python

Satu berkas `.py` untuk Python 3.10+ tanpa dependensi:

- `ApiError` dengan `status` dan `body`;
- `TypedDict` per schema, field wajib ditandai `Required[...]`;
- method snake_case per operasi; parameter wajib menjadi argumen posisional,
  parameter opsional menjadi keyword dengan default `None`;
- transport `urllib` dengan timeout yang bisa diatur.

## cURL dan fetch

Per endpoint, contoh panggilan disusun dengan nilai contoh dari schema:
path terisi, query wajib terpasang, header auth berupa placeholder
`$API_TOKEN`, dan badan JSON hasil mock. Contoh yang sama dipakai tombol
uji kirim di explorer.
