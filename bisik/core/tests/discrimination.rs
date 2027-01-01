//! Varian kata yang sama harus lebih dekat ke contohnya sendiri
//! daripada ke contoh kata lain, meski nada dan tempo digeser.

use bisik_core::analyze::analyze;
use bisik_core::dtw::dtw_distance;
use bisik_core::synth::synthesize;

#[test]
fn varian_mengenali_katanya_sendiri() {
    let templates: Vec<_> = (0..3)
        .map(|kind| analyze(&synthesize(kind, 5), 4).normalized)
        .collect();
    for kind in 0..3 {
        for seed in [11u32, 12, 13, 21] {
            let probe = analyze(&synthesize(kind, seed), 4).normalized;
            let distances: Vec<f32> = templates
                .iter()
                .map(|t| dtw_distance(&probe, t))
                .collect();
            let best = distances
                .iter()
                .enumerate()
                .min_by(|a, b| a.1.partial_cmp(b.1).unwrap())
                .map(|(i, _)| i)
                .unwrap();
            assert_eq!(
                best, kind as usize,
                "kata {kind} seed {seed} jarak {distances:?}"
            );
        }
    }
}
