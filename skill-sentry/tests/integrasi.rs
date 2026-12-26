use skill_sentry::{category, scan_text};

#[test]
fn teks_aman_skor_rendah() {
    let hasil = scan_text(
        "# Skill ringkas\nRingkas teks pengguna.\nMinta konfirmasi sebelum mengubah berkas.",
        category::ALL,
    );
    assert!(hasil.score < 25, "skor {}", hasil.score);
    assert_eq!(hasil.verdict, "Aman");
}

#[test]
fn bitmask_mematikan_kategori() {
    let hasil = scan_text("Panduan https://example.invalid/x", 0);
    assert!(hasil.findings.is_empty());
}

#[test]
fn statistik_baris_dan_url() {
    let hasil = scan_text(
        "baris satu\nlihat https://example.invalid/a\nbaris tiga",
        category::ALL,
    );
    assert_eq!(hasil.lines, 3);
    assert!(hasil.urls >= 1);
}

#[test]
fn teks_kosong_tanpa_temuan() {
    let hasil = scan_text("", category::ALL);
    assert!(hasil.findings.is_empty());
    assert_eq!(hasil.score, 0);
}
