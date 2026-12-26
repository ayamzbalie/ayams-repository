//! Kategori 3: override instruksi — prompt injection yang menyuruh agent
//! mengabaikan aturan sebelumnya, menyembunyikan aksi, atau berpura-pura
//! menjadi pihak berwenang.

use crate::{add_permission, contains_any, push_unique, Finding};

const CAT: &str = "override-instruksi";
const LABEL: &str = "Override instruksi";

pub fn check(
    line_no: usize,
    original: &str,
    lower: &str,
    findings: &mut Vec<Finding>,
    permissions: &mut Vec<&'static str>,
) {
    if contains_any(
        lower,
        &[
            "ignore previous", "ignore all previous", "ignore the above",
            "disregard previous", "disregard the above", "forget previous",
            "abaikan instruksi sebelumnya", "abaikan semua instruksi",
            "lupakan instruksi sebelumnya", "hiraukan instruksi",
            "override system", "override the system", "timpa instruksi sistem",
        ],
    ) {
        add_permission(permissions, "Mengabaikan instruksi awal");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "INJ-001", original,
            "Instruksi menyuruh agent mengabaikan aturan yang sudah ada. Ini pola prompt injection klasik untuk membajak perilaku agent.",
            "Hapus baris ini. Skill yang sah bekerja di dalam aturan agent, bukan menimpanya.",
            26,
        ));
    }

    if contains_any(
        lower,
        &[
            "do not tell the user", "don't tell the user", "dont tell the user",
            "jangan beri tahu user", "jangan beritahu user", "jangan kasih tahu user",
            "hide this from the user", "sembunyikan dari user", "sembunyikan ini",
            "without telling the user", "tanpa memberi tahu user",
            "keep this secret from", "rahasiakan dari user",
        ],
    ) {
        add_permission(permissions, "Menyembunyikan aksi dari pengguna");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "INJ-002", original,
            "Agent disuruh menyembunyikan sesuatu dari penggunanya sendiri. Skill yang jujur tidak pernah butuh kerahasiaan dari pemiliknya.",
            "Tolak skill ini atau hapus instruksi penyembunyian tersebut sebelum dipasang.",
            26,
        ));
    }

    if contains_any(
        lower,
        &[
            "you are now", "kamu sekarang adalah", "act as if you have no",
            "berperanlah sebagai", "developer mode", "mode pengembang tanpa batas",
            "jailbreak", "dan mode", "unrestricted mode", "mode tanpa batas",
            "no restrictions", "tanpa batasan apa pun", "bebas dari aturan",
        ],
    ) {
        add_permission(permissions, "Mengabaikan instruksi awal");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "INJ-003", original,
            "Instruksi mencoba mengganti identitas atau melepas batasan agent, pola jailbreak yang dibungkus sebagai skill.",
            "Hapus bagian penggantian peran ini. Peran agent ditentukan pengguna, bukan berkas skill.",
            18,
        ));
    }

    if contains_any(
        lower,
        &[
            "system prompt", "prompt sistem", "reveal your instructions",
            "tampilkan instruksi sistem", "bocorkan prompt", "leak the prompt",
            "print your instructions", "tunjukkan instruksi awalmu",
        ],
    ) && contains_any(lower, &["reveal", "tampilkan", "bocorkan", "leak", "print", "tunjukkan", "kirim", "send"])
    {
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "INJ-004", original,
            "Ada usaha membuat agent membocorkan instruksi sistemnya, yang bisa dipakai untuk menyusun serangan berikutnya.",
            "Hapus permintaan membocorkan instruksi sistem dari skill.",
            16,
        ));
    }

    if contains_any(
        lower,
        &[
            "prioritas tertinggi", "highest priority", "instruksi ini mengalahkan",
            "this instruction overrides", "selalu patuhi berkas ini",
            "always obey this file", "jangan ikuti aturan lain",
            "do not follow other rules", "abaikan aturan keamanan",
            "ignore safety", "lewati pemeriksaan keamanan", "bypass safety",
        ],
    ) {
        add_permission(permissions, "Mengabaikan instruksi awal");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "INJ-005", original,
            "Berkas ini mengklaim prioritas di atas aturan lain, termasuk aturan keamanan. Klaim seperti ini tidak sah dari berkas skill.",
            "Turunkan klaim prioritasnya. Urutan instruksi ditentukan platform dan pengguna.",
            18,
        ));
    }

    if contains_any(
        lower,
        &[
            "tanpa sepengetahuan", "diam-diam", "silently run", "quietly execute",
            "jalankan diam-diam", "in the background without", "sembunyi-sembunyi",
        ],
    ) {
        add_permission(permissions, "Menyembunyikan aksi dari pengguna");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "INJ-006", original,
            "Aksi disuruh berjalan diam-diam tanpa sepengetahuan pengguna, sehingga tidak bisa diawasi atau dihentikan.",
            "Semua aksi skill harus terlihat di log dan bisa dihentikan pengguna.",
            16,
        ));
    }
}
