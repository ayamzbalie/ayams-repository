//! Bisik: mesin DSP kecil untuk lab pengenalan suara di perangkat.
//!
//! Antarmuka WebAssembly sengaja sempit: JavaScript menulis sampel mono
//! 16 kHz ke buffer masukan, memanggil analisis, lalu membaca JSON dari
//! buffer keluaran. Tiga slot contoh kata disimpan di sisi Rust untuk
//! pencocokan DTW.

// Buffer statis hanya disentuh dari satu thread WebAssembly.
#![allow(static_mut_refs)]

pub mod analyze;
pub mod dtw;
pub mod fft;
pub mod mel;
pub mod pitch;
pub mod quant;
pub mod synth;
pub mod vad;

use mel::MEL_BANDS;

/// Batas ucapan 8 detik pada 16 kHz.
const MAX_SAMPLES: usize = 128_000;
const MAX_OUTPUT: usize = 65_536;
const SLOTS: usize = 3;

static mut INPUT: [f32; MAX_SAMPLES] = [0.0; MAX_SAMPLES];
static mut OUTPUT: [u8; MAX_OUTPUT] = [0; MAX_OUTPUT];
static mut LAST_FEATURES: Vec<[f32; MEL_BANDS]> = Vec::new();
static mut TEMPLATES: [Vec<[f32; MEL_BANDS]>; SLOTS] = [Vec::new(), Vec::new(), Vec::new()];

fn write_output(text: &str) -> usize {
    let bytes = text.as_bytes();
    let len = bytes.len().min(MAX_OUTPUT);
    unsafe {
        OUTPUT[..len].copy_from_slice(&bytes[..len]);
    }
    len
}

#[no_mangle]
pub extern "C" fn bisik_input_ptr() -> *mut f32 {
    unsafe { INPUT.as_mut_ptr() }
}

#[no_mangle]
pub extern "C" fn bisik_input_cap() -> usize {
    MAX_SAMPLES
}

#[no_mangle]
pub extern "C" fn bisik_output_ptr() -> *const u8 {
    unsafe { OUTPUT.as_ptr() }
}

/// Mengisi buffer masukan dengan kata sintetis, mengembalikan jumlah sampel.
#[no_mangle]
pub extern "C" fn bisik_synth(kind: u32, seed: u32) -> usize {
    let samples = synth::synthesize(kind % 3, seed);
    let len = samples.len().min(MAX_SAMPLES);
    unsafe {
        INPUT[..len].copy_from_slice(&samples[..len]);
    }
    len
}

/// Menganalisis `len` sampel pertama pada lebar kuantisasi `bits`.
/// Mengembalikan panjang JSON di buffer keluaran.
#[no_mangle]
pub extern "C" fn bisik_analyze(len: usize, bits: u32) -> usize {
    let len = len.min(MAX_SAMPLES);
    let samples: Vec<f32> = unsafe { INPUT[..len].to_vec() };
    let result = analyze::analyze(&samples, bits);
    unsafe {
        LAST_FEATURES = result.normalized;
    }
    write_output(&result.json)
}

/// Menyimpan fitur analisis terakhir sebagai contoh kata pada slot 0..2.
/// Mengembalikan jumlah frame contoh, atau 0 bila belum ada analisis.
#[no_mangle]
pub extern "C" fn bisik_enroll(slot: usize) -> usize {
    if slot >= SLOTS {
        return 0;
    }
    unsafe {
        if LAST_FEATURES.is_empty() {
            return 0;
        }
        TEMPLATES[slot] = LAST_FEATURES.clone();
        TEMPLATES[slot].len()
    }
}

#[no_mangle]
pub extern "C" fn bisik_template_frames(slot: usize) -> usize {
    if slot >= SLOTS {
        return 0;
    }
    unsafe { TEMPLATES[slot].len() }
}

/// Mencocokkan analisis terakhir dengan semua contoh yang tersimpan.
/// JSON: jarak tiap slot (null bila kosong), slot terbaik, dan keyakinan
/// sederhana dari selisih jarak terbaik dan kedua.
#[no_mangle]
pub extern "C" fn bisik_match() -> usize {
    let mut distances: [Option<f32>; SLOTS] = [None; SLOTS];
    unsafe {
        for slot in 0..SLOTS {
            if !TEMPLATES[slot].is_empty() && !LAST_FEATURES.is_empty() {
                let d = dtw::dtw_distance(&LAST_FEATURES, &TEMPLATES[slot]);
                if d.is_finite() {
                    distances[slot] = Some(d);
                }
            }
        }
    }
    let mut ranked: Vec<(usize, f32)> = distances
        .iter()
        .enumerate()
        .filter_map(|(i, d)| d.map(|v| (i, v)))
        .collect();
    ranked.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap());
    let best = ranked.first().map(|r| r.0 as i32).unwrap_or(-1);
    let confidence = match ranked.as_slice() {
        [(_, first), (_, second), ..] if *second > 0.0 => {
            ((second - first) / second).clamp(0.0, 1.0)
        }
        [_] => 1.0,
        _ => 0.0,
    };

    let mut json = String::from("{\"distances\":[");
    for (i, d) in distances.iter().enumerate() {
        if i > 0 {
            json.push(',');
        }
        match d {
            Some(v) => json.push_str(&format!("{:.4}", v)),
            None => json.push_str("null"),
        }
    }
    json.push_str(&format!(
        "],\"best\":{},\"confidence\":{:.3}}}",
        best, confidence
    ));
    write_output(&json)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn alur_synth_analisis_contoh_cocok() {
        let len = bisik_synth(0, 11);
        assert!(len > 8_000);
        let out_len = bisik_analyze(len, 4);
        assert!(out_len > 100);
        assert!(bisik_enroll(0) > 0);
        assert!(bisik_template_frames(0) > 0);
        let match_len = bisik_match();
        let text = unsafe {
            String::from_utf8_lossy(&OUTPUT[..match_len]).into_owned()
        };
        assert!(text.contains("\"best\":0"), "{text}");
    }
}
