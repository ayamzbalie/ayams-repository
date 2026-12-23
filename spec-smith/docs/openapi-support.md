# Dukungan OpenAPI

Target utama OpenAPI 3.0 dan 3.1 dalam format JSON.

## Didukung

- `info`, `servers`, `tags`, `components.schemas`, `components.securitySchemes`
- Semua method HTTP: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS, TRACE
- Parameter bersama di level path dan parameter per operasi (path, query, header)
- `requestBody` dan `responses` dengan `application/json`
- `$ref` internal, termasuk parameter dan request body yang dirujuk
- Schema: `enum`, `const`, `nullable`, tipe union 3.1 (`type: ["string", "null"]`),
  `allOf`, `anyOf`, `oneOf`, `additionalProperties`, array bersarang, objek inline
- `example`, `default`, `format` (uuid, date-time, date, email, uri), `pattern`
  kode pos untuk mock
- `deprecated`, `security` per operasi

## Belum didukung

- Masukan YAML (ubah ke JSON dulu, mis. dengan `yq -o=json`)
- `$ref` ke berkas atau URL eksternal
- Callback, webhook, dan link antar-operasi
- Multipart/form-data sebagai badan permintaan bertipe (tetap tampil di explorer)
- Skema keamanan selain bearer/API key pada contoh panggilan (nama skema tetap
  ditampilkan sebagai penanda auth)
