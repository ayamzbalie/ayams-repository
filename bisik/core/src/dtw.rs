//! Dynamic time warping untuk mencocokkan ucapan dengan contoh kata.
//!
//! Jarak dinormalkan oleh panjang jalur, jadi kata yang diucapkan lebih
//! lambat tidak otomatis kalah dari kata yang pendek.

use crate::mel::MEL_BANDS;

fn frame_distance(a: &[f32; MEL_BANDS], b: &[f32; MEL_BANDS]) -> f32 {
    let sum: f32 = (0..MEL_BANDS).map(|m| (a[m] - b[m]).powi(2)).sum();
    (sum / MEL_BANDS as f32).sqrt()
}

/// Jarak DTW rata-rata per langkah. `f32::INFINITY` bila salah satu kosong.
pub fn dtw_distance(a: &[[f32; MEL_BANDS]], b: &[[f32; MEL_BANDS]]) -> f32 {
    if a.is_empty() || b.is_empty() {
        return f32::INFINITY;
    }
    let (n, m) = (a.len(), b.len());
    // Jendela Sakoe-Chiba 25% membatasi jalur yang tidak masuk akal.
    let band = ((n.max(m) as f32 * 0.25) as usize).max(4);
    let mut prev = vec![f32::INFINITY; m];
    let mut curr = vec![f32::INFINITY; m];
    for i in 0..n {
        let center = i * m / n.max(1);
        let lo = center.saturating_sub(band);
        let hi = (center + band + 1).min(m);
        for j in 0..m {
            curr[j] = f32::INFINITY;
        }
        for j in lo..hi {
            let cost = frame_distance(&a[i], &b[j]);
            let best = if i == 0 && j == 0 {
                0.0
            } else {
                let up = if i > 0 { prev[j] } else { f32::INFINITY };
                let left = if j > 0 { curr[j - 1] } else { f32::INFINITY };
                let diag = if i > 0 && j > 0 { prev[j - 1] } else { f32::INFINITY };
                up.min(left).min(diag)
            };
            if best.is_finite() {
                curr[j] = best + cost;
            }
        }
        std::mem::swap(&mut prev, &mut curr);
    }
    let total = prev[m - 1];
    if total.is_finite() {
        total / (n + m) as f32
    } else {
        f32::INFINITY
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn seq(offset: f32, len: usize) -> Vec<[f32; MEL_BANDS]> {
        (0..len)
            .map(|i| {
                let mut frame = [0.0f32; MEL_BANDS];
                for (m, v) in frame.iter_mut().enumerate() {
                    *v = ((i + m) as f32 * 0.3 + offset).sin();
                }
                frame
            })
            .collect()
    }

    #[test]
    fn urutan_sama_jarak_nol() {
        let a = seq(0.0, 40);
        assert!(dtw_distance(&a, &a) < 1e-6);
    }

    #[test]
    fn urutan_berbeda_lebih_jauh() {
        let a = seq(0.0, 40);
        let near = seq(0.05, 44);
        let far = seq(2.4, 40);
        assert!(dtw_distance(&a, &near) < dtw_distance(&a, &far));
    }
}
