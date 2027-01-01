//! Filterbank mel dan fitur log-mel per frame.
//!
//! Parameter mengikuti resep ASR kecil yang umum: sample rate 16 kHz,
//! jendela 25 ms, hop 10 ms, 24 pita mel dari 80 Hz sampai 7,6 kHz.

use crate::fft::{hann, power_spectrum};

pub const SAMPLE_RATE: u32 = 16_000;
pub const FRAME_LEN: usize = 400;
pub const HOP: usize = 160;
pub const FFT_LEN: usize = 512;
pub const MEL_BANDS: usize = 24;
const F_MIN: f32 = 80.0;
const F_MAX: f32 = 7_600.0;

fn hz_to_mel(hz: f32) -> f32 {
    2595.0 * (1.0 + hz / 700.0).log10()
}

fn mel_to_hz(mel: f32) -> f32 {
    700.0 * (10f32.powf(mel / 2595.0) - 1.0)
}

/// Tepi segitiga filterbank dalam satuan bin FFT.
fn filter_edges() -> Vec<(usize, usize, usize)> {
    let mel_min = hz_to_mel(F_MIN);
    let mel_max = hz_to_mel(F_MAX);
    let points: Vec<usize> = (0..=MEL_BANDS + 1)
        .map(|i| {
            let mel = mel_min + (mel_max - mel_min) * i as f32 / (MEL_BANDS + 1) as f32;
            let hz = mel_to_hz(mel);
            ((hz / SAMPLE_RATE as f32) * FFT_LEN as f32).floor() as usize
        })
        .collect();
    (0..MEL_BANDS)
        .map(|m| (points[m], points[m + 1].max(points[m] + 1), points[m + 2].max(points[m + 1] + 1)))
        .collect()
}

/// Memotong sinyal menjadi frame log-mel. Frame terakhir yang tidak penuh
/// tetap dihitung dengan padding nol supaya ekor kata tidak hilang.
pub fn log_mel_frames(samples: &[f32]) -> Vec<[f32; MEL_BANDS]> {
    if samples.is_empty() {
        return Vec::new();
    }
    let window = hann(FRAME_LEN);
    let edges = filter_edges();
    let frame_count = ((samples.len().saturating_sub(1)) / HOP) + 1;
    let mut frames = Vec::with_capacity(frame_count);

    // Pre-emphasis ringan menonjolkan frekuensi tinggi seperti pada ASR.
    let mut emphasized = Vec::with_capacity(samples.len());
    let mut prev = 0.0f32;
    for &s in samples {
        emphasized.push(s - 0.97 * prev);
        prev = s;
    }

    for f in 0..frame_count {
        let start = f * HOP;
        let mut buf = vec![0.0f32; FFT_LEN];
        for i in 0..FRAME_LEN {
            if start + i < emphasized.len() {
                buf[i] = emphasized[start + i] * window[i];
            }
        }
        let power = power_spectrum(&buf);
        let mut frame = [0.0f32; MEL_BANDS];
        for (m, &(left, center, right)) in edges.iter().enumerate() {
            let mut energy = 0.0f32;
            for bin in left..right.min(power.len()) {
                let weight = if bin < center {
                    (bin - left) as f32 / (center - left).max(1) as f32
                } else {
                    (right - bin) as f32 / (right - center).max(1) as f32
                };
                energy += power[bin] * weight;
            }
            frame[m] = (energy + 1e-10).ln();
        }
        frames.push(frame);
    }
    frames
}

/// Menormalkan tiap pita mel ke rerata nol dan simpangan satu, agar jarak
/// antarucapan tidak didominasi volume rekaman.
pub fn normalize(frames: &[[f32; MEL_BANDS]]) -> Vec<[f32; MEL_BANDS]> {
    if frames.is_empty() {
        return Vec::new();
    }
    let n = frames.len() as f32;
    let mut mean = [0.0f32; MEL_BANDS];
    for frame in frames {
        for m in 0..MEL_BANDS {
            mean[m] += frame[m] / n;
        }
    }
    let mut var = [0.0f32; MEL_BANDS];
    for frame in frames {
        for m in 0..MEL_BANDS {
            var[m] += (frame[m] - mean[m]).powi(2) / n;
        }
    }
    frames
        .iter()
        .map(|frame| {
            let mut out = [0.0f32; MEL_BANDS];
            for m in 0..MEL_BANDS {
                out[m] = (frame[m] - mean[m]) / var[m].sqrt().max(0.35);
            }
            out
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jumlah_frame_mengikuti_hop() {
        let samples = vec![0.1f32; SAMPLE_RATE as usize];
        let frames = log_mel_frames(&samples);
        assert_eq!(frames.len(), 100);
    }

    #[test]
    fn nada_tinggi_mengisi_pita_atas() {
        let samples: Vec<f32> = (0..SAMPLE_RATE as usize)
            .map(|i| (2.0 * std::f32::consts::PI * 3000.0 * i as f32 / SAMPLE_RATE as f32).sin() * 0.5)
            .collect();
        let frames = log_mel_frames(&samples);
        let mid = frames[50];
        let peak = mid
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.partial_cmp(b.1).unwrap())
            .map(|(i, _)| i)
            .unwrap();
        assert!(peak >= 14, "puncak pita {peak} terlalu rendah untuk 3 kHz");
    }
}
