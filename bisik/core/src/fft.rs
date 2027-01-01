//! FFT radix-2 iteratif untuk jendela analisis 512 titik.

use std::f32::consts::PI;

/// Menghitung spektrum daya dari sinyal real sepanjang `n` (pangkat dua).
/// Mengembalikan `n / 2 + 1` bin daya.
pub fn power_spectrum(input: &[f32]) -> Vec<f32> {
    let n = input.len();
    assert!(n.is_power_of_two(), "panjang FFT harus pangkat dua");
    let mut re = input.to_vec();
    let mut im = vec![0.0f32; n];

    // Urutan bit-reversed.
    let mut j = 0usize;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }

    let mut len = 2usize;
    while len <= n {
        let ang = -2.0 * PI / len as f32;
        let (wr, wi) = (ang.cos(), ang.sin());
        let mut i = 0;
        while i < n {
            let (mut cwr, mut cwi) = (1.0f32, 0.0f32);
            for k in 0..len / 2 {
                let a = i + k;
                let b = a + len / 2;
                let tr = re[b] * cwr - im[b] * cwi;
                let ti = re[b] * cwi + im[b] * cwr;
                re[b] = re[a] - tr;
                im[b] = im[a] - ti;
                re[a] += tr;
                im[a] += ti;
                let next_wr = cwr * wr - cwi * wi;
                cwi = cwr * wi + cwi * wr;
                cwr = next_wr;
            }
            i += len;
        }
        len <<= 1;
    }

    (0..=n / 2)
        .map(|k| re[k] * re[k] + im[k] * im[k])
        .collect()
}

/// Jendela Hann sepanjang `n`.
pub fn hann(n: usize) -> Vec<f32> {
    if n <= 1 {
        return vec![1.0; n];
    }
    (0..n)
        .map(|i| 0.5 - 0.5 * (2.0 * PI * i as f32 / (n - 1) as f32).cos())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sinus_murni_memuncak_di_binnya() {
        let n = 512;
        let bin = 32;
        let signal: Vec<f32> = (0..n)
            .map(|i| (2.0 * PI * bin as f32 * i as f32 / n as f32).sin())
            .collect();
        let power = power_spectrum(&signal);
        let peak = power
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.partial_cmp(b.1).unwrap())
            .map(|(i, _)| i)
            .unwrap();
        assert_eq!(peak, bin);
    }

    #[test]
    fn hann_nol_di_ujung() {
        let w = hann(64);
        assert!(w[0].abs() < 1e-6);
        assert!((w[32] - 1.0).abs() < 0.01);
    }
}
