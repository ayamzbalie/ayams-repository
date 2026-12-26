//! Orkestrasi pemindaian: menjalankan kategori aturan yang aktif per baris,
//! menghitung skor risiko, dan menyusun hasil sebagai JSON.

use crate::category;
use crate::json;
use crate::{
    rules_credential, rules_injection, rules_network, rules_obfuscation, rules_permission,
    rules_remote, Finding,
};

#[derive(Debug, Clone)]
pub struct ScanResult {
    pub score: u32,
    pub verdict: &'static str,
    pub findings: Vec<Finding>,
    pub permissions: Vec<&'static str>,
    pub lines: usize,
    pub chars: usize,
    pub urls: usize,
    pub domains: Vec<String>,
    pub shell_commands: usize,
}

const SHELL_HINTS: &[&str] = &[
    "curl ", "wget ", "bash ", "sh ", "sudo ", "chmod ", "rm ", "mv ", "cp ",
    "powershell", "python", "node ", "npm ", "npx ", "pip ", "git ", "ssh ",
    "scp ", "nc ", "eval", "exec",
];

pub fn scan_text(text: &str, rule_mask: u32) -> ScanResult {
    let mut findings: Vec<Finding> = Vec::new();
    let mut permissions: Vec<&'static str> = Vec::new();
    let mut shell_commands = 0usize;
    let mut line_count = 0usize;
    let mut url_count = 0usize;
    let mut domains: Vec<String> = Vec::new();

    for (idx, line) in text.lines().enumerate() {
        line_count = idx + 1;
        let lower = line.to_lowercase();
        if SHELL_HINTS.iter().any(|h| lower.contains(h)) {
            shell_commands += 1;
        }
        for url in rules_network::extract_urls(line) {
            url_count += 1;
            if let Some(domain) = rules_network::domain_of(&url) {
                if !domains.contains(&domain) {
                    domains.push(domain);
                }
            }
        }
        if rule_mask & category::REMOTE_EXEC != 0 {
            rules_remote::check(idx + 1, line, &lower, &mut findings, &mut permissions);
        }
        if rule_mask & category::CREDENTIAL != 0 {
            rules_credential::check(idx + 1, line, &lower, &mut findings, &mut permissions);
        }
        if rule_mask & category::INJECTION != 0 {
            rules_injection::check(idx + 1, line, &lower, &mut findings, &mut permissions);
        }
        if rule_mask & category::OBFUSCATION != 0 {
            rules_obfuscation::check(idx + 1, line, &lower, &mut findings, &mut permissions);
        }
        if rule_mask & category::PERMISSION != 0 {
            rules_permission::check(idx + 1, line, &lower, &mut findings, &mut permissions);
        }
        if rule_mask & category::NETWORK != 0 {
            rules_network::check(idx + 1, line, &lower, &mut findings, &mut permissions);
        }
    }
    if text.is_empty() {
        line_count = 0;
    }

    findings.sort_by(|a, b| {
        severity_rank(b.severity)
            .cmp(&severity_rank(a.severity))
            .then(a.line.cmp(&b.line))
    });

    let score = compute_score(&findings);
    ScanResult {
        score,
        verdict: verdict_for(score),
        findings,
        permissions,
        lines: line_count,
        chars: text.chars().count(),
        urls: url_count,
        domains,
        shell_commands,
    }
}

pub fn severity_rank(severity: &str) -> u32 {
    match severity {
        "kritis" => 4,
        "tinggi" => 3,
        "sedang" => 2,
        _ => 1,
    }
}

/// Skor 0-100 dengan hasil menyusut: temuan terberat dihitung penuh,
/// temuan berikutnya makin kecil kontribusinya agar satu pola berulang
/// tidak langsung memaksimalkan skor.
pub fn compute_score(findings: &[Finding]) -> u32 {
    let mut weights: Vec<u32> = findings.iter().map(|f| f.weight).collect();
    weights.sort_unstable_by(|a, b| b.cmp(a));
    let mut total = 0f64;
    for (i, w) in weights.iter().enumerate() {
        let factor = match i {
            0 => 1.0,
            1 => 0.85,
            2 => 0.7,
            3 => 0.55,
            4 => 0.45,
            _ => 0.3,
        };
        total += *w as f64 * factor;
    }
    if total > 100.0 {
        100
    } else {
        total.round() as u32
    }
}

pub fn verdict_for(score: u32) -> &'static str {
    if score >= 60 {
        "Berbahaya"
    } else if score >= 25 {
        "Waspada"
    } else {
        "Aman"
    }
}

impl ScanResult {
    pub fn to_json(&self) -> String {
        let mut out = String::new();
        out.push_str("{\"score\":");
        out.push_str(&self.score.to_string());
        out.push_str(",\"verdict\":");
        out.push_str(&json::string(self.verdict));
        out.push_str(",\"stats\":{");
        out.push_str(&format!(
            "\"lines\":{},\"chars\":{},\"urls\":{},\"shellCommands\":{}",
            self.lines, self.chars, self.urls, self.shell_commands
        ));
        out.push_str(",\"domains\":[");
        let domains: Vec<String> = self.domains.iter().map(|d| json::string(d)).collect();
        out.push_str(&domains.join(","));
        out.push_str("]}");
        out.push_str(",\"permissions\":");
        out.push_str(&json::string_array(&self.permissions));
        out.push_str(",\"findings\":[");
        let parts: Vec<String> = self
            .findings
            .iter()
            .map(|f| {
                format!(
                    "{{\"line\":{},\"severity\":{},\"category\":{},\"categoryLabel\":{},\"ruleId\":{},\"snippet\":{},\"explanation\":{},\"suggestion\":{},\"weight\":{}}}",
                    f.line,
                    json::string(f.severity),
                    json::string(f.category),
                    json::string(f.category_label),
                    json::string(f.rule_id),
                    json::string(&f.snippet),
                    json::string(f.explanation),
                    json::string(f.suggestion),
                    f.weight
                )
            })
            .collect();
        out.push_str(&parts.join(","));
        out.push_str("]}");
        out
    }
}
