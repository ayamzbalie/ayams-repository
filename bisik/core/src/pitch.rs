//! Perkiraan nada dasar dengan autokorelasi pada frame bersuara.

use crate::mel::SAMPLE_RATE;

const MIN_HZ: f32 = 70.0;
const MAX_HZ: f32 = 400.0;

/// Nada dasar median dari beberapa frame terkuat, atau 0 bila tak bersuara.
pub fn median_pitch(samples: &[f32], segments: &[(f32, f32)]) -> f32 {
    let mut estimates = Vec::new();
    for &(start, end) in segments {
        let mut t = start + 0.05;
        while t + 0.04 < end && estimates.len() < 24 {
            let offset = (t * SAMPLE_RATE as f32) as usize;
            let frame_len = (0.04 * SAMPLE_RATE as f32) as usize;
            if offset + frame_len <= samples.len() {
                if let Some(hz) = autocorrelate(&samples[offset..offset + frame_len]) {
                    estimates.push(hz);
                }
            }
            t += 0.07;
        }
    }
    if estimates.is_empty() {
        return 0.0;
    }
    estimates.sort_by(|a, b| a.partial_cmp(b).unwrap());
    estimates[estimates.len() / 2]
}

fn autocorrelate(frame: &[f32]) -> Option<f32> {
    let mean = frame.iter().sum::<f32>() / frame.len() as f32;
    let centered: Vec<f32> = frame.iter().map(|s| s - mean).collect();
    let energy: f32 = centered.iter().map(|s| s * s).sum();
    if energy < 1e-6 {
        return None;
    }
    let min_lag = (SAMPLE_RATE as f32 / MAX_HZ) as usize;
    let max_lag = ((SAMPLE_RATE as f32 / MIN_HZ) as usize).min(frame.len() - 1);
    let mut best_lag = 0usize;
    let mut best_corr = 0.0f32;
    for lag in min_lag..=max_lag {
        let mut corr = 0.0f32;
        for i in 0..frame.len() - lag {
            corr += centered[i] * centered[i + lag];
        }
        corr /= energy;
        if corr > best_corr {
            best_corr = corr;
            best_lag = lag;
        }
    }
    if best_corr < 0.35 || best_lag == 0 {
        return None;
    }
    Some(SAMPLE_RATE as f32 / best_lag as f32)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn membaca_nada_120_hz() {
        let samples: Vec<f32> = (0..SAMPLE_RATE as usize)
            .map(|i| {
                let t = i as f32 / SAMPLE_RATE as f32;
                (2.0 * std::f32::consts::PI * 120.0 * t).sin() * 0.4
                    + (2.0 * std::f32::consts::PI * 240.0 * t).sin() * 0.2
            })
            .collect();
        let hz = median_pitch(&samples, &[(0.0, 1.0)]);
        assert!((hz - 120.0).abs() < 6.0, "pitch {hz}");
    }
}
