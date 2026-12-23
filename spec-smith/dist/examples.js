const toko = {
    openapi: "3.1.0",
    info: {
        title: "API Toko Nusantara",
        version: "2.3.0",
        description: "Katalog produk, keranjang, dan pesanan untuk toko daring.",
    },
    servers: [{ url: "https://api.toko-nusantara.id/v2", description: "Produksi" }],
    tags: [{ name: "Produk" }, { name: "Pesanan" }],
    paths: {
        "/produk": {
            get: {
                operationId: "listProduk",
                summary: "Daftar produk",
                tags: ["Produk"],
                parameters: [
                    { name: "kategori", in: "query", schema: { type: "string", enum: ["kopi", "batik", "rempah", "kerajinan"] } },
                    { name: "limit", in: "query", schema: { type: "integer", default: 20, minimum: 1, maximum: 100 } },
                    { name: "cursor", in: "query", schema: { type: "string" }, description: "Kursor halaman berikutnya" },
                ],
                responses: {
                    "200": {
                        description: "Halaman produk",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/HalamanProduk" } } },
                    },
                    "400": { description: "Parameter tidak valid", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                },
            },
            post: {
                operationId: "buatProduk",
                summary: "Buat produk baru",
                tags: ["Produk"],
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { "application/json": { schema: { $ref: "#/components/schemas/ProdukBaru" } } },
                },
                responses: {
                    "201": { description: "Produk dibuat", content: { "application/json": { schema: { $ref: "#/components/schemas/Produk" } } } },
                    "401": { description: "Belum masuk", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                    "422": { description: "Validasi gagal", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                },
            },
        },
        "/produk/{produkId}": {
            parameters: [{ name: "produkId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
            get: {
                operationId: "ambilProduk",
                summary: "Detail produk",
                tags: ["Produk"],
                responses: {
                    "200": { description: "Satu produk", content: { "application/json": { schema: { $ref: "#/components/schemas/Produk" } } } },
                    "404": { description: "Tidak ditemukan", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                },
            },
            patch: {
                operationId: "ubahProduk",
                summary: "Ubah sebagian produk",
                tags: ["Produk"],
                security: [{ bearerAuth: [] }],
                requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProdukUbah" } } } },
                responses: {
                    "200": { description: "Produk terbaru", content: { "application/json": { schema: { $ref: "#/components/schemas/Produk" } } } },
                    "404": { description: "Tidak ditemukan", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                },
            },
            delete: {
                operationId: "hapusProduk",
                summary: "Hapus produk",
                tags: ["Produk"],
                security: [{ bearerAuth: [] }],
                responses: {
                    "204": { description: "Terhapus" },
                    "404": { description: "Tidak ditemukan", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                },
            },
        },
        "/pesanan": {
            post: {
                operationId: "buatPesanan",
                summary: "Buat pesanan dari keranjang",
                tags: ["Pesanan"],
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string" }, description: "Kunci anti duplikat" },
                ],
                requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PesananBaru" } } } },
                responses: {
                    "201": { description: "Pesanan dibuat", content: { "application/json": { schema: { $ref: "#/components/schemas/Pesanan" } } } },
                    "409": { description: "Stok tidak cukup", content: { "application/json": { schema: { $ref: "#/components/schemas/Galat" } } } },
                },
            },
            get: {
                summary: "Daftar pesanan saya",
                tags: ["Pesanan"],
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: "status", in: "query", schema: { type: "string", enum: ["menunggu", "dibayar", "dikirim", "selesai", "batal"] } },
                ],
                responses: {
                    "200": {
                        description: "Daftar pesanan",
                        content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Pesanan" } } } },
                    },
                },
            },
        },
    },
    components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
        schemas: {
            Produk: {
                type: "object",
                required: ["id", "nama", "harga", "stok"],
                properties: {
                    id: { type: "string", format: "uuid" },
                    nama: { type: "string", example: "Kopi Gayo 200g" },
                    kategori: { type: "string", enum: ["kopi", "batik", "rempah", "kerajinan"] },
                    harga: { type: "integer", minimum: 0, description: "Harga dalam rupiah" },
                    stok: { type: "integer", minimum: 0 },
                    rating: { type: ["number", "null"], minimum: 0, maximum: 5 },
                    foto: { type: "array", items: { type: "string", format: "uri" } },
                    dibuatPada: { type: "string", format: "date-time" },
                },
            },
            ProdukBaru: {
                type: "object",
                required: ["nama", "harga"],
                properties: {
                    nama: { type: "string", minLength: 3 },
                    kategori: { type: "string", enum: ["kopi", "batik", "rempah", "kerajinan"] },
                    harga: { type: "integer", minimum: 0 },
                    stok: { type: "integer", default: 0 },
                },
            },
            ProdukUbah: {
                type: "object",
                properties: {
                    nama: { type: "string" },
                    harga: { type: "integer", minimum: 0 },
                    stok: { type: "integer", minimum: 0 },
                },
            },
            HalamanProduk: {
                type: "object",
                required: ["data"],
                properties: {
                    data: { type: "array", items: { $ref: "#/components/schemas/Produk" } },
                    cursorBerikut: { type: ["string", "null"] },
                    total: { type: "integer" },
                },
            },
            PesananBaru: {
                type: "object",
                required: ["items", "alamat"],
                properties: {
                    items: {
                        type: "array",
                        items: {
                            type: "object",
                            required: ["produkId", "jumlah"],
                            properties: {
                                produkId: { type: "string", format: "uuid" },
                                jumlah: { type: "integer", minimum: 1 },
                            },
                        },
                    },
                    alamat: { $ref: "#/components/schemas/Alamat" },
                    catatan: { type: "string" },
                },
            },
            Alamat: {
                type: "object",
                required: ["jalan", "kota", "kodePos"],
                properties: {
                    jalan: { type: "string" },
                    kota: { type: "string", example: "Semarang" },
                    kodePos: { type: "string", pattern: "^[0-9]{5}$" },
                },
            },
            Pesanan: {
                type: "object",
                required: ["id", "status", "total"],
                properties: {
                    id: { type: "string", format: "uuid" },
                    status: { type: "string", enum: ["menunggu", "dibayar", "dikirim", "selesai", "batal"] },
                    total: { type: "integer" },
                    alamat: { $ref: "#/components/schemas/Alamat" },
                    dibuatPada: { type: "string", format: "date-time" },
                },
            },
            Galat: {
                type: "object",
                required: ["kode", "pesan"],
                properties: {
                    kode: { type: "string", example: "STOK_HABIS" },
                    pesan: { type: "string" },
                    detail: { type: "object", additionalProperties: { type: "string" } },
                },
            },
        },
    },
};
const pembayaran = {
    openapi: "3.0.3",
    info: { title: "API Pembayaran Kilat", version: "1.4.0", description: "Tagihan, pembayaran QRIS, dan webhook." },
    servers: [{ url: "https://api.bayar-kilat.id" }],
    paths: {
        "/tagihan": {
            post: {
                operationId: "buatTagihan",
                summary: "Buat tagihan QRIS",
                tags: ["Tagihan"],
                security: [{ apiKey: [] }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["jumlah", "referensi"],
                                properties: {
                                    jumlah: { type: "integer", minimum: 1000 },
                                    referensi: { type: "string" },
                                    kedaluwarsaMenit: { type: "integer", default: 15 },
                                },
                            },
                        },
                    },
                },
                responses: {
                    "201": {
                        description: "Tagihan dibuat",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["id", "qrString", "status"],
                                    properties: {
                                        id: { type: "string" },
                                        qrString: { type: "string" },
                                        status: { type: "string", enum: ["aktif", "dibayar", "kedaluwarsa"] },
                                    },
                                },
                            },
                        },
                    },
                    "400": { description: "Jumlah tidak valid" },
                },
            },
        },
        "/tagihan/{id}": {
            get: {
                operationId: "cekTagihan",
                summary: "Cek status tagihan",
                tags: ["Tagihan"],
                security: [{ apiKey: [] }],
                parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
                responses: { "200": { description: "Status tagihan" }, "404": { description: "Tidak ditemukan" } },
            },
        },
    },
    components: {
        securitySchemes: { apiKey: { type: "apiKey", in: "header", name: "X-API-Key" } },
        schemas: {},
    },
};
const cuaca = {
    openapi: "3.1.0",
    info: { title: "API Cuaca Kota", version: "0.9.0" },
    servers: [{ url: "https://cuaca.contoh.id/v1" }],
    paths: {
        "/prakiraan": {
            get: {
                operationId: "prakiraan",
                summary: "Prakiraan per jam",
                tags: ["Cuaca"],
                parameters: [
                    { name: "kota", in: "query", required: true, schema: { type: "string" }, example: "Semarang" },
                    { name: "jam", in: "query", schema: { type: "integer", default: 24, maximum: 168 } },
                ],
                responses: {
                    "200": {
                        description: "Prakiraan",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: {
                                        kota: { type: "string" },
                                        perJam: {
                                            type: "array",
                                            items: {
                                                type: "object",
                                                properties: {
                                                    waktu: { type: "string", format: "date-time" },
                                                    suhu: { type: "number" },
                                                    peluangHujan: { type: "number", minimum: 0, maximum: 1 },
                                                    kondisi: { type: "string", enum: ["cerah", "berawan", "hujan", "badai"] },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    components: { schemas: {} },
};
export const EXAMPLES = [
    { id: "toko", label: "Toko Nusantara", hint: "7 operasi · 8 schema · bearer", spec: toko },
    { id: "bayar", label: "Pembayaran Kilat", hint: "2 operasi · API key", spec: pembayaran },
    { id: "cuaca", label: "Cuaca Kota", hint: "1 operasi · tanpa schema", spec: cuaca },
];
export function exampleText(id) {
    const found = EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0];
    return JSON.stringify(found?.spec ?? {}, null, 2);
}
