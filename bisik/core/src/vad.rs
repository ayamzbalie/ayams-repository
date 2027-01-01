//! Deteksi aktivitas suara berbasis energi frame.
//!
//! Ambang adaptif: lantai derau diambil dari persentil rendah energi,
//! lalu segmen digabung bila jedanya di bawah 200 ms dan dibuang bila
//! lebih pendek dari 80 ms.

use crate::mel::{HOP, SAMPLE_RATE};

/// Segmen suara dalam detik: (mulai, selesai).
pub fn voice_segments(samples: &[f32]) -> Vec<(f32, f32)> {
    if samples.len() < HOP {
        return Vec::new();
    }
    let frame_count = samples.len() / HOP;
    let mut energy_db = Vec::with_capacity(frame_count);
    for f in 0..frame_count {
        let slice = &samples[f * HOP..(f + 1) * HOP];
        let mean_square = slice.iter().map(|s| s * s).sum::<f32>() / HOP as f32;
        energy_db.push(10.0 * (mean_square + 1e-12).log10());
    }

    let mut sorted = energy_db.clone();
    sorted.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let floor = sorted[(frame_count / 10).min(frame_count - 1)];
    let peak = sorted[frame_count - 1];
    if peak < -55.0 {
        return Vec::new();
    }
    let threshold = floor + (peak - floor) * 0.32;

    let hop_sec = HOP as f32 / SAMPLE_RATE as f32;
    let mut segments: Vec<(f32, f32)> = Vec::new();
    let mut start: Option<usize> = None;
    for (i, &db) in energy_db.iter().enumerate() {
        if db > threshold && start.is_none() {
            start = Some(i);
        } else if db <= threshold {
            if let Some(s) = start.take() {
                segments.push((s as f32 * hop_sec, i as f32 * hop_sec));
            }
        }
    }
    if let Some(s) = start {
        segments.push((s as f32 * hop_sec, frame_count as f32 * hop_sec));
    }

    // Gabung jeda pendek (letupan konsonan di tengah kata), buang serpihan.
    let mut merged: Vec<(f32, f32)> = Vec::new();
    for seg in segments {
        if let Some(last) = merged.last_mut() {
            if seg.0 - last.1 < 0.20 {
                last.1 = seg.1;
                continue;
            }
        }
        merged.push(seg);
    }
    merged.retain(|(a, b)| b - a >= 0.08);
    merged
}

/// Porsi sinyal yang dianggap senyap, 0..1.
pub fn silence_ratio(samples: &[f32], segments: &[(f32, f32)]) -> f32 {
    let total = samples.len() as f32 / SAMPLE_RATE as f32;
    if total <= 0.0 {
        return 1.0;
    }
    let voiced: f32 = segments.iter().map(|(a, b)| b - a).sum();
    (1.0 - voiced / total).clamp(0.0, 1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn menemukan_bunyi_di_tengah_senyap() {
        let mut samples = vec![0.0f32; SAMPLE_RATE as usize * 2];
        for i in 8000..24000 {
            samples[i] = (i as f32 * 0.11).sin() * 0.4;
        }
        let segments = voice_segments(&samples);
        assert_eq!(segments.len(), 1);
        assert!((segments[0].0 - 0.5).abs() < 0.1);
        assert!((segments[0].1 - 1.5).abs() < 0.1);
    }

    #[test]
    fn senyap_total_tanpa_segmen() {
        let samples = vec![0.0f32; SAMPLE_RATE as usize];
        assert!(voice_segments(&samples).is_empty());
    }
}
