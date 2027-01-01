//! Merangkai seluruh pengukuran satu ucapan menjadi laporan JSON.

use crate::mel::{log_mel_frames, normalize, MEL_BANDS, SAMPLE_RATE};
use crate::{pitch, quant, vad};

pub struct Analysis {
    pub json: String,
    pub normalized: Vec<[f32; MEL_BANDS]>,
}

fn fmt(value: f32, digits: usize) -> String {
    if value.is_finite() {
        format!("{:.*}", digits, value)
    } else {
        "0".to_string()
    }
}

/// Menggabungkan frame mel menjadi paling banyak 96 kolom untuk digambar,
/// dinormalkan 0..1 terhadap rentang ucapan ini.
fn display_columns(frames: &[[f32; MEL_BANDS]]) -> Vec<[f32; MEL_BANDS]> {
    if frames.is_empty() {
        return Vec::new();
    }
    let target = frames.len().min(96);
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    for frame in frames {
        for &v in frame {
            min = min.min(v);
            max = max.max(v);
        }
    }
    let span = (max - min).max(1e-6);
    (0..target)
        .map(|col| {
            let start = col * frames.len() / target;
            let end = ((col + 1) * frames.len() / target).max(start + 1);
            let mut out = [0.0f32; MEL_BANDS];
            for frame in &frames[start..end] {
                for m in 0..MEL_BANDS {
                    out[m] = out[m].max((frame[m] - min) / span);
                }
            }
            out
        })
        .collect()
}

pub fn analyze(samples: &[f32], bits: u32) -> Analysis {
    let duration = samples.len() as f32 / SAMPLE_RATE as f32;
    let peak = samples.iter().fold(0.0f32, |a, s| a.max(s.abs()));
    let mean_square = if samples.is_empty() {
        0.0
    } else {
        samples.iter().map(|s| s * s).sum::<f32>() / samples.len() as f32
    };
    let rms_db = 10.0 * (mean_square + 1e-12).log10();
    let crossings = samples
        .windows(2)
        .filter(|w| (w[0] >= 0.0) != (w[1] >= 0.0))
        .count();
    let zcr = if duration > 0.0 {
        crossings as f32 / duration
    } else {
        0.0
    };
    let clipped = samples.iter().filter(|s| s.abs() >= 0.999).count();

    let segments = vad::voice_segments(samples);
    let silence = vad::silence_ratio(samples, &segments);
    let pitch_hz = pitch::median_pitch(samples, &segments);

    let frames = log_mel_frames(samples);
    let normalized = normalize(&frames);
    let flat: Vec<f32> = frames.iter().flat_map(|f| f.iter().copied()).collect();
    let q = quant::report(&flat, bits);
    let columns = display_columns(&frames);

    let mut json = String::with_capacity(16_384);
    json.push('{');
    json.push_str(&format!(
        "\"duration\":{},\"peak\":{},\"rmsDb\":{},\"zcr\":{},\"clipped\":{},\"silence\":{},\"pitchHz\":{},\"frames\":{}",
        fmt(duration, 3),
        fmt(peak, 4),
        fmt(rms_db, 2),
        fmt(zcr, 1),
        clipped,
        fmt(silence, 3),
        fmt(pitch_hz, 1),
        frames.len()
    ));
    json.push_str(",\"segments\":[");
    for (i, (a, b)) in segments.iter().enumerate() {
        if i > 0 {
            json.push(',');
        }
        json.push_str(&format!("[{},{}]", fmt(*a, 3), fmt(*b, 3)));
    }
    json.push_str("],\"quant\":{");
    json.push_str(&format!(
        "\"bits\":{},\"levels\":{},\"sizeMiB\":{},\"snrDb\":{},\"mae\":{}",
        q.bits,
        q.levels,
        fmt(q.size_mib as f32, 2),
        fmt(q.feature_snr_db, 2),
        fmt(q.feature_mae, 4)
    ));
    json.push_str("},\"mel\":[");
    for (i, col) in columns.iter().enumerate() {
        if i > 0 {
            json.push(',');
        }
        json.push('[');
        for (m, v) in col.iter().enumerate() {
            if m > 0 {
                json.push(',');
            }
            json.push_str(&fmt(*v, 3));
        }
        json.push(']');
    }
    json.push_str("]}");

    Analysis { json, normalized }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::synth::synthesize;

    #[test]
    fn laporan_kata_sintetis_lengkap() {
        let samples = synthesize(1, 3);
        let result = analyze(&samples, 4);
        assert!(result.json.contains("\"segments\":[["));
        assert!(result.json.contains("\"sizeMiB\":33."));
        assert!(!result.normalized.is_empty());
    }
}
