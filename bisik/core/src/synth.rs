//! Sintesis kata contoh berbasis formant.
//!
//! Tiga kata contoh dibedakan oleh lintasan formant F1/F2 tiap suku kata,
//! meniru perbedaan vokal pada ucapan manusia. Seed mengubah nada dasar,
//! tempo, dan derau napas, sehingga contoh dan uji tidak pernah identik.

use crate::mel::SAMPLE_RATE;
use std::f32::consts::PI;

struct Syllable {
    f1: f32,
    f2: f32,
    seconds: f32,
    burst: bool,
}

/// Lintasan vokal tiap kata: halo (a-o), buka (u-a), tutup (u-u rapat).
fn word_plan(kind: u32) -> Vec<Syllable> {
    match kind {
        0 => vec![
            Syllable { f1: 730.0, f2: 1090.0, seconds: 0.34, burst: false },
            Syllable { f1: 450.0, f2: 800.0, seconds: 0.42, burst: false },
        ],
        1 => vec![
            Syllable { f1: 300.0, f2: 640.0, seconds: 0.30, burst: true },
            Syllable { f1: 730.0, f2: 1090.0, seconds: 0.40, burst: true },
        ],
        _ => vec![
            Syllable { f1: 300.0, f2: 640.0, seconds: 0.26, burst: true },
            Syllable { f1: 320.0, f2: 700.0, seconds: 0.30, burst: true },
        ],
    }
}

fn lcg(state: &mut u32) -> f32 {
    *state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    ((*state >> 9) & 0x7fff) as f32 / 16384.0 - 1.0
}

/// Membuat ucapan sintetis 16 kHz. `kind`: 0 halo, 1 buka, 2 tutup.
pub fn synthesize(kind: u32, seed: u32) -> Vec<f32> {
    let mut rng = seed.wrapping_mul(2_654_435_761).wrapping_add(97);
    let f0_base = 108.0 + (seed % 5) as f32 * 9.0;
    let tempo = 0.92 + (seed % 3) as f32 * 0.09;
    let plan = word_plan(kind);

    let lead = (0.18 * SAMPLE_RATE as f32) as usize;
    let tail = (0.22 * SAMPLE_RATE as f32) as usize;
    let mut out = vec![0.0f32; lead];
    let mut phase = 0.0f32;

    for (index, syl) in plan.iter().enumerate() {
        if syl.burst {
            // Letupan konsonan: derau pendek berfrekuensi tinggi.
            let burst_len = (0.045 * SAMPLE_RATE as f32) as usize;
            let mut prev = 0.0f32;
            for i in 0..burst_len {
                let noise = lcg(&mut rng);
                let hp = noise - 0.85 * prev;
                prev = noise;
                let env = (i as f32 / burst_len as f32 * PI).sin();
                out.push(hp * 0.16 * env);
            }
        }
        let len = (syl.seconds * tempo * SAMPLE_RATE as f32) as usize;
        let next = plan.get(index + 1);
        for i in 0..len {
            let t = i as f32 / len as f32;
            // Formant meluncur ke suku kata berikutnya di sepertiga akhir.
            let glide = if t > 0.66 { (t - 0.66) / 0.34 } else { 0.0 };
            let (f1, f2) = match next {
                Some(n) => (
                    syl.f1 + (n.f1 - syl.f1) * glide * 0.55,
                    syl.f2 + (n.f2 - syl.f2) * glide * 0.55,
                ),
                None => (syl.f1, syl.f2),
            };
            let f0 = f0_base * (1.0 + 0.06 * (t * PI).sin() - 0.05 * t);
            phase += 2.0 * PI * f0 / SAMPLE_RATE as f32;
            let mut sample = 0.0f32;
            for harmonic in 1..=28 {
                let freq = f0 * harmonic as f32;
                if freq > 7600.0 {
                    break;
                }
                let g1 = (-((freq - f1) / 260.0).powi(2)).exp();
                let g2 = (-((freq - f2) / 340.0).powi(2)).exp() * 0.8;
                let rolloff = 1.0 / (1.0 + freq / 1400.0);
                sample += (phase * harmonic as f32).sin() * (g1 + g2) * rolloff;
            }
            let attack = (t / 0.12).min(1.0);
            let release = ((1.0 - t) / 0.18).min(1.0);
            let env = attack * release;
            let breath = lcg(&mut rng) * 0.012;
            out.push(sample * 0.30 * env + breath * env);
        }
    }
    out.extend(std::iter::repeat(0.0).take(tail));
    // Normalkan puncak agar tidak clipping saat diputar atau dianalisis.
    let peak = out.iter().fold(0.0f32, |a, s| a.max(s.abs()));
    if peak > 0.82 {
        let gain = 0.82 / peak;
        for sample in &mut out {
            *sample *= gain;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tiga_kata_berbeda_dan_terdengar() {
        for kind in 0..3 {
            let samples = synthesize(kind, 7);
            let peak = samples.iter().fold(0.0f32, |a, s| a.max(s.abs()));
            assert!(samples.len() > SAMPLE_RATE as usize / 2);
            assert!(peak > 0.05 && peak < 1.2, "kind {kind} peak {peak}");
        }
    }

    #[test]
    fn seed_mengubah_ucapan() {
        let a = synthesize(0, 1);
        let b = synthesize(0, 2);
        assert_ne!(a.len(), b.len());
    }
}
