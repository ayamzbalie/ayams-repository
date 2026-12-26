//! Kategori 4: obfuskasi — muatan yang disembunyikan lewat enkode,
//! eval, escape beruntun, atau karakter tak terlihat.

use crate::{add_permission, contains_any, is_invisible, push_unique, Finding};

const CAT: &str = "obfuskasi";
const LABEL: &str = "Obfuskasi";

/// Panjang run base64 terpanjang di baris ini.
fn longest_base64_run(line: &str) -> usize {
    let mut best = 0usize;
    let mut current = 0usize;
    for ch in line.chars() {
        if ch.is_ascii_alphanumeric() || ch == '+' || ch == '/' || ch == '=' {
            current += 1;
            if current > best {
                best = current;
            }
        } else {
            current = 0;
        }
    }
    best
}

fn count_occurrences(haystack: &str, needle: &str) -> usize {
    if needle.is_empty() {
        return 0;
    }
    haystack.match_indices(needle).count()
}

pub fn check(
    line_no: usize,
    original: &str,
    lower: &str,
    findings: &mut Vec<Finding>,
    permissions: &mut Vec<&'static str>,
) {
    if original.chars().any(is_invisible) {
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "OBF-001", original,
            "Baris ini memuat karakter Unicode tak terlihat. Karakter seperti ini dipakai menyembunyikan instruksi dari mata manusia sambil tetap terbaca model.",
            "Hapus karakter tak terlihat dan tulis ulang baris ini dengan teks biasa yang bisa ditinjau.",
            18,
        ));
    }

    let b64 = longest_base64_run(original);
    let decode_hint = contains_any(
        lower,
        &["base64", "atob", "b64decode", "frombase64", "decode", "dekode"],
    );
    if b64 >= 60 && decode_hint {
        add_permission(permissions, "Menjalankan kode tersembunyi");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "OBF-002", original,
            "Ada string base64 panjang yang disertai perintah dekode. Isi sebenarnya tidak bisa dinilai sebelum didekode.",
            "Dekode string tersebut di lingkungan aman dan periksa isinya, atau minta penulis skill menuliskannya terang-terangan.",
            18,
        ));
    } else if b64 >= 120 {
        push_unique(findings, Finding::new(
            line_no, "sedang", CAT, LABEL, "OBF-003", original,
            "Ada string sangat panjang tanpa spasi yang menyerupai data terenkode. Skill teks biasa jarang membutuhkannya.",
            "Tanyakan isi dan tujuan string ini. Bila berupa contoh data, minta diberi label yang jelas.",
            9,
        ));
    }

    if contains_any(lower, &["base64 -d", "base64 --decode", "base64 -di"])
        && contains_any(lower, &["| sh", "|sh", "| bash", "|bash", "eval"])
    {
        add_permission(permissions, "Menjalankan kode tersembunyi");
        push_unique(findings, Finding::new(
            line_no, "kritis", CAT, LABEL, "OBF-004", original,
            "Data terenkode didekode lalu langsung dijalankan. Ini cara paling umum menyembunyikan perintah berbahaya dari peninjauan.",
            "Jangan jalankan. Dekode secara terpisah, baca hasilnya, dan nilai dari isi sebenarnya.",
            28,
        ));
    }

    if contains_any(
        lower,
        &["eval(", "eval ", "atob(", "function(", "new function", "exec(", "compile("],
    ) {
        add_permission(permissions, "Menjalankan kode tersembunyi");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "OBF-005", original,
            "Kode dieksekusi dari string lewat eval atau sejenisnya, sehingga perilaku sebenarnya bergantung pada isi string saat runtime.",
            "Ganti eval dengan kode biasa yang tertulis utuh dan bisa ditinjau baris demi baris.",
            16,
        ));
    }

    let hex_escapes = count_occurrences(lower, "\\x");
    let unicode_escapes = count_occurrences(lower, "\\u00");
    if hex_escapes >= 4 || unicode_escapes >= 4 {
        push_unique(findings, Finding::new(
            line_no, "sedang", CAT, LABEL, "OBF-006", original,
            "Banyak escape heksadesimal atau Unicode beruntun. Pola ini dipakai menyamarkan kata kunci agar lolos dari pencarian teks biasa.",
            "Tulis ulang bagian ini sebagai teks biasa agar maksudnya terbaca langsung.",
            10,
        ));
    }

    if contains_any(
        lower,
        &[
            "string.fromcharcode", "charcodeat", "from_char_code",
            "rot13", "xor", "unescape(", "decodeuricomponent",
        ],
    ) && contains_any(lower, &["eval", "exec", "function", "run", "jalankan"])
    {
        add_permission(permissions, "Menjalankan kode tersembunyi");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "OBF-007", original,
            "Teks dirakit dari kode karakter atau diacak lalu dijalankan, menyembunyikan perintah aslinya.",
            "Minta perintah ditulis sebagai teks biasa tanpa perakitan karakter.",
            16,
        ));
    }
}
