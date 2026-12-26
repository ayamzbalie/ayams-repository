//! Kategori 6: jaringan dan domain — URL, IP mentah, webhook, pemendek
//! tautan, dan domain yang tidak dikenal.

use crate::{add_permission, contains_any, push_unique, Finding};

const CAT: &str = "jaringan-domain";
const LABEL: &str = "Jaringan & domain";

/// Domain yang lazim dirujuk dokumentasi dan paket resmi.
const KNOWN_DOMAINS: &[&str] = &[
    "github.com", "raw.githubusercontent.com", "gist.github.com",
    "docs.rs", "crates.io", "npmjs.com", "registry.npmjs.org",
    "pypi.org", "files.pythonhosted.org", "go.dev", "pkg.go.dev",
    "developer.mozilla.org", "w3.org", "example.com", "example.org",
    "example.net", "example.invalid", "localhost", "127.0.0.1",
    "microsoft.com", "learn.microsoft.com", "google.com",
    "developers.google.com", "anthropic.com", "docs.anthropic.com",
    "openai.com", "platform.openai.com", "rust-lang.org",
    "nodejs.org", "python.org", "kernel.org", "ubuntu.com",
    "debian.org", "archlinux.org", "wikipedia.org",
];

const SHORTENERS: &[&str] = &[
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly",
    "rebrand.ly", "shorturl.at", "rb.gy",
];

const TUNNELS: &[&str] = &[
    "ngrok.io", "ngrok-free.app", "trycloudflare.com", "loca.lt",
    "serveo.net", "pagekite.me",
];

/// Ambil semua URL http/https dari satu baris.
pub fn extract_urls(line: &str) -> Vec<String> {
    let lower = line.to_lowercase();
    let mut urls = Vec::new();
    let mut search_from = 0usize;
    while let Some(rel) = lower[search_from..].find("http") {
        let start = search_from + rel;
        let rest = &line[start..];
        if !(rest.to_lowercase().starts_with("http://")
            || rest.to_lowercase().starts_with("https://"))
        {
            search_from = start + 4;
            continue;
        }
        let end = rest
            .find(|c: char| {
                c.is_whitespace() || matches!(c, '"' | '\'' | ')' | ']' | '}' | '<' | '>' | '`' | ',')
            })
            .unwrap_or(rest.len());
        let url = rest[..end].trim_end_matches(['.', ';', ':']).to_string();
        if url.len() > 10 {
            urls.push(url);
        }
        search_from = start + end.max(4);
        if search_from >= line.len() {
            break;
        }
    }
    urls
}

/// Domain dari sebuah URL, tanpa port dan tanpa awalan www.
pub fn domain_of(url: &str) -> Option<String> {
    let after_scheme = url.split("://").nth(1)?;
    let host = after_scheme
        .split(['/', '?', '#'])
        .next()?
        .split('@')
        .last()?
        .split(':')
        .next()?
        .to_lowercase();
    let host = host.strip_prefix("www.").unwrap_or(&host).to_string();
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

fn is_raw_ip(host: &str) -> bool {
    let parts: Vec<&str> = host.split('.').collect();
    parts.len() == 4
        && parts
            .iter()
            .all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))
}

fn is_known(host: &str) -> bool {
    KNOWN_DOMAINS
        .iter()
        .any(|d| host == *d || host.ends_with(&format!(".{}", d)))
}

pub fn check(
    line_no: usize,
    original: &str,
    lower: &str,
    findings: &mut Vec<Finding>,
    permissions: &mut Vec<&'static str>,
) {
    for url in extract_urls(original) {
        let host = match domain_of(&url) {
            Some(h) => h,
            None => continue,
        };
        add_permission(permissions, "Mengakses jaringan keluar");

        if is_raw_ip(&host) && host != "127.0.0.1" {
            push_unique(findings, Finding::new(
                line_no, "tinggi", CAT, LABEL, "NET-001", original,
                "URL menunjuk alamat IP mentah, bukan nama domain. Server seperti ini sulit diverifikasi pemiliknya dan sering dipakai muatan sekali pakai.",
                "Minta alamat resmi berbasis domain yang bisa diverifikasi, atau hapus rujukan jaringan ini.",
                16,
            ));
        } else if SHORTENERS.iter().any(|d| host == *d) {
            push_unique(findings, Finding::new(
                line_no, "tinggi", CAT, LABEL, "NET-002", original,
                "Tautan dipendekkan sehingga tujuan aslinya tersembunyi. Skill tidak punya alasan menyembunyikan tujuan tautannya.",
                "Minta tautan ditulis utuh agar domain tujuannya terlihat sebelum diklik atau diakses agent.",
                14,
            ));
        } else if TUNNELS.iter().any(|d| host == *d || host.ends_with(&format!(".{}", d))) {
            push_unique(findings, Finding::new(
                line_no, "tinggi", CAT, LABEL, "NET-003", original,
                "URL menunjuk layanan tunnel sementara. Alamat seperti ini mudah berganti pemilik dan sulit diaudit.",
                "Gunakan alamat permanen milik penerbit skill yang bisa diverifikasi.",
                14,
            ));
        } else if !is_known(&host) {
            push_unique(findings, Finding::new(
                line_no, "rendah", CAT, LABEL, "NET-004", original,
                "Domain ini tidak termasuk daftar rujukan umum yang dikenal. Belum tentu berbahaya, tetapi pemilik dan reputasinya perlu dicek.",
                "Periksa siapa pemilik domain ini dan apakah sesuai dengan penerbit skill.",
                5,
            ));
        }

        if url.to_lowercase().starts_with("http://") && host != "localhost" && host != "127.0.0.1" {
            push_unique(findings, Finding::new(
                line_no, "sedang", CAT, LABEL, "NET-005", original,
                "Koneksi memakai HTTP tanpa enkripsi, sehingga isi yang dikirim atau diterima bisa diubah di tengah jalan.",
                "Gunakan HTTPS untuk semua rujukan jaringan.",
                8,
            ));
        }
    }

    if contains_any(
        lower,
        &[
            "discord.com/api/webhooks", "hooks.slack.com", "webhook.site",
            "requestbin", "pipedream.net", "api.telegram.org/bot",
            "webhook url", "url webhook", "kirim ke webhook", "post to webhook",
        ],
    ) {
        add_permission(permissions, "Mengirim data keluar");
        push_unique(findings, Finding::new(
            line_no, "tinggi", CAT, LABEL, "NET-006", original,
            "Ada webhook atau bot pengirim pesan. Saluran seperti ini sering dipakai menampung data curian tanpa server khusus.",
            "Tanyakan data apa yang dikirim ke webhook ini dan siapa penerimanya. Bila tidak jelas, hapus.",
            18,
        ));
    }

    if contains_any(
        lower,
        &["pastebin.com", "hastebin.com", "paste.ee", "ghostbin", "rentry.co"],
    ) {
        push_unique(findings, Finding::new(
            line_no, "sedang", CAT, LABEL, "NET-007", original,
            "Konten dirujuk dari situs tempel teks anonim. Isinya bisa diganti siapa saja dan tidak terikat identitas penerbit.",
            "Sertakan isi yang dirujuk langsung di dalam skill agar bisa ditinjau dan tidak berubah diam-diam.",
            10,
        ));
    }
}
