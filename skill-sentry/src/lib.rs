//! SkillSentry: mesin pemindaian statis untuk file skill, instruksi agent,
//! konfigurasi MCP, dan script pendamping.
//!
//! Seluruh logika inti ditulis dalam Rust murni tanpa crate eksternal agar
//! bisa dikompilasi ke WebAssembly mentah dan diuji secara native.

pub mod json;
pub mod rules_credential;
pub mod rules_injection;
pub mod rules_network;
pub mod rules_obfuscation;
pub mod rules_permission;
pub mod rules_remote;
pub mod wasm_api;
pub mod scan;

pub use scan::{scan_text, ScanResult};

/// Bit kategori aturan. Nilai yang sama dipakai UI untuk mengirim bitmask.
pub mod category {
    pub const REMOTE_EXEC: u32 = 1;
    pub const CREDENTIAL: u32 = 2;
    pub const INJECTION: u32 = 4;
    pub const OBFUSCATION: u32 = 8;
    pub const PERMISSION: u32 = 16;
    pub const NETWORK: u32 = 32;
    pub const ALL: u32 = REMOTE_EXEC | CREDENTIAL | INJECTION | OBFUSCATION | PERMISSION | NETWORK;
}

/// Satu temuan pada satu baris konten.
#[derive(Debug, Clone)]
pub struct Finding {
    pub line: usize,
    pub severity: &'static str,
    pub category: &'static str,
    pub category_label: &'static str,
    pub rule_id: &'static str,
    pub snippet: String,
    pub explanation: &'static str,
    pub suggestion: &'static str,
    pub weight: u32,
}

impl Finding {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        line: usize,
        severity: &'static str,
        category: &'static str,
        category_label: &'static str,
        rule_id: &'static str,
        original: &str,
        explanation: &'static str,
        suggestion: &'static str,
        weight: u32,
    ) -> Self {
        Finding {
            line,
            severity,
            category,
            category_label,
            rule_id,
            snippet: make_snippet(original),
            explanation,
            suggestion,
            weight,
        }
    }
}

/// Cuplikan baris yang dipangkas agar laporan tetap ringkas.
pub fn make_snippet(original: &str) -> String {
    let trimmed = original.trim();
    let mut out = String::new();
    for (i, ch) in trimmed.chars().enumerate() {
        if i >= 140 {
            out.push_str("...");
            break;
        }
        // Karakter tak terlihat ditampilkan sebagai penanda agar terlihat di laporan.
        if is_invisible(ch) {
            out.push_str("[tak-terlihat]");
        } else {
            out.push(ch);
        }
    }
    out
}

pub fn is_invisible(ch: char) -> bool {
    matches!(
        ch,
        '\u{200b}' | '\u{200c}' | '\u{200d}' | '\u{2060}' | '\u{feff}' | '\u{00ad}'
    )
}

/// Benar bila salah satu pola muncul di teks (teks sudah huruf kecil).
pub fn contains_any(text: &str, patterns: &[&str]) -> bool {
    patterns.iter().any(|p| text.contains(p))
}

/// Catat cakupan izin sekali saja, urutan kemunculan dipertahankan.
pub fn add_permission(list: &mut Vec<&'static str>, item: &'static str) {
    if !list.contains(&item) {
        list.push(item);
    }
}

/// Tambahkan temuan bila aturan yang sama belum tercatat di baris yang sama.
pub fn push_unique(findings: &mut Vec<Finding>, finding: Finding) {
    if findings
        .iter()
        .any(|f| f.line == finding.line && f.rule_id == finding.rule_id)
    {
        return;
    }
    findings.push(finding);
}
