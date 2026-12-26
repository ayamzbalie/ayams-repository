//! Pembangun JSON minimal tanpa crate eksternal.

/// Escape string agar aman ditaruh di dalam JSON.
pub fn escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 8);
    for ch in input.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out
}

/// String JSON lengkap dengan tanda kutip.
pub fn string(input: &str) -> String {
    format!("\"{}\"", escape(input))
}

/// Array JSON dari daftar string.
pub fn string_array(items: &[&str]) -> String {
    let parts: Vec<String> = items.iter().map(|i| string(i)).collect();
    format!("[{}]", parts.join(","))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escape_tanda_kutip_dan_backslash() {
        assert_eq!(escape("a\"b\\c"), "a\\\"b\\\\c");
    }

    #[test]
    fn escape_kontrol() {
        assert_eq!(escape("a\nb\tc"), "a\\nb\\tc");
    }

    #[test]
    fn array_string() {
        assert_eq!(string_array(&["x", "y"]), "[\"x\",\"y\"]");
        assert_eq!(string_array(&[]), "[]");
    }
}
