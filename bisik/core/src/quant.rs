//! Simulasi kuantisasi bobot model dan fitur.
//!
//! Model acuan berukuran 70 juta parameter: pada 4 bit per bobot ukurannya
//! sekitar 33 MiB, sekelas model ASR mungil yang beredar untuk perangkat.
//! Galat diukur langsung dengan mengkuantisasi fitur log-mel ucapan ini.

/// Jumlah parameter model acuan.
pub const PARAMS: f64 = 70_000_000.0;

#[derive(Debug, Clone, Copy)]
pub struct QuantReport {
    pub bits: u32,
    pub levels: u32,
    pub size_mib: f64,
    pub feature_snr_db: f32,
    pub feature_mae: f32,
}

/// Ukuran bobot dalam MiB untuk lebar bit tertentu.
pub fn model_size_mib(bits: u32) -> f64 {
    PARAMS * bits as f64 / 8.0 / 1_048_576.0
}

/// Mengkuantisasi nilai ke kisi seragam `bits` lalu mengembalikan galatnya.
pub fn quantize_values(values: &[f32], bits: u32) -> (f32, f32) {
    if values.is_empty() {
        return (0.0, 0.0);
    }
    let min = values.iter().cloned().fold(f32::INFINITY, f32::min);
    let max = values.iter().cloned().fold(f32::NEG_INFINITY, f32::max);
    let levels = (1u32 << bits) as f32;
    let step = ((max - min) / (levels - 1.0)).max(1e-9);
    let mut signal = 0.0f32;
    let mut noise = 0.0f32;
    let mut abs_err = 0.0f32;
    for &v in values {
        let code = ((v - min) / step).round().clamp(0.0, levels - 1.0);
        let restored = min + code * step;
        signal += v * v;
        noise += (v - restored).powi(2);
        abs_err += (v - restored).abs();
    }
    let snr = if noise > 0.0 {
        10.0 * (signal / noise).log10()
    } else {
        99.0
    };
    (snr, abs_err / values.len() as f32)
}

pub fn report(features: &[f32], bits: u32) -> QuantReport {
    let bits = bits.clamp(2, 16);
    let (snr, mae) = quantize_values(features, bits);
    QuantReport {
        bits,
        levels: 1u32 << bits,
        size_mib: model_size_mib(bits),
        feature_snr_db: snr,
        feature_mae: mae,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn int4_sekitar_33_mib() {
        let size = model_size_mib(4);
        assert!((size - 33.4).abs() < 0.2, "ukuran {size}");
    }

    #[test]
    fn bit_lebih_banyak_galat_lebih_kecil() {
        let values: Vec<f32> = (0..2000).map(|i| (i as f32 * 0.37).sin() * 4.0).collect();
        let (_, mae4) = quantize_values(&values, 4);
        let (_, mae8) = quantize_values(&values, 8);
        assert!(mae8 < mae4 / 8.0);
    }
}
