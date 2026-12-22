"""Rekomendasi perbaikan yang spesifik dan terurut dampak."""

def recommendations(cfg, summary, failures):
    recs=[]
    def add(priority,title,detail,impact): recs.append(dict(priority=priority,title=title,detail=detail,impact=impact))
    top = max(failures, key=failures.get) if failures else None
    if cfg.instruction < 60:
        add(1,"Perjelas instruksi dan kriteria selesai","Tambahkan contoh input-output, batasan file, dan definisi selesai yang bisa diuji.","Menekan salah paham pada tugas ambigu.")
    if cfg.hooks < 55:
        add(1,"Pasang hook verifikasi otomatis","Jalankan lint, type-check, dan test terkait sebelum agent menyatakan selesai.","Menangkap regresi lebih awal.")
    if cfg.sandbox < 65 or cfg.network_access:
        add(1,"Perketat sandbox","Batasi filesystem ke workspace, matikan jaringan default, dan minta izin untuk perintah destruktif.","Menurunkan risiko keamanan secara langsung.")
    if cfg.memory < 45:
        add(2,"Beri memori proyek terstruktur","Simpan keputusan arsitektur dan konvensi dalam berkas ringkas yang selalu dimuat.","Membantu tugas refactor dan migrasi.")
    if cfg.tools < 45:
        add(2,"Tambah perkakas pencarian dan test","Berikan pencarian kode semantik, runner test terarah, dan akses log CI.","Mengurangi tebakan dan putaran gagal.")
    if cfg.tools > 92:
        add(3,"Kurangi perkakas yang tumpang tindih","Terlalu banyak pilihan tool menaikkan biaya dan peluang salah pilih.","Latensi dan token lebih ramping.")
    if cfg.hooks > 94:
        add(3,"Longgarkan hook yang memblokir palsu","Pisahkan peringatan dari kegagalan keras agar agent tidak berhenti di isu kosmetik.","Pass rate naik tanpa melepas gerbang penting.")
    if cfg.review < 25 and summary["security_risk"] > 18:
        add(2,"Tambah review manusia untuk perubahan berisiko","Wajibkan persetujuan pada auth, migrasi, dan pembayaran saja.","Risiko turun tanpa memperlambat semua tugas.")
    if cfg.token_budget_k < 100:
        add(2,"Naikkan budget token per tugas","Budget saat ini sering habis sebelum verifikasi selesai pada tugas besar.","Lebih sedikit kegagalan di tengah jalan.")
    if cfg.retry == 0:
        add(3,"Aktifkan satu retry terarah","Ulangi hanya setelah membaca error, bukan mengulang prompt yang sama.","Memulihkan kegagalan sesaat dengan biaya kecil.")
    if top == "budget" and cfg.token_budget_k >= 100:
        add(2,"Ringkas konteks sebelum retry","Buang log mentah, simpan ringkasan error dan diff terakhir.","Retry lebih murah dan lebih fokus.")
    if not recs:
        add(3,"Pertahankan konfigurasi, uji di tugas nyata","Konfigurasi sudah seimbang. Validasi dengan 10 tugas historis tim sebelum mengubah apa pun.","Menghindari optimasi berdasarkan simulasi semata.")
    return sorted(recs, key=lambda r:r["priority"])[:6]
