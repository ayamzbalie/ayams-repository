/*
#ifndef RF_RNG_H
#define RF_RNG_H

/* Splitmix64: kecil, cepat, dan sepenuhnya deterministik.
   Seed yang sama selalu menghasilkan urutan pilihan aktor yang sama,
   di mesin mana pun, sehingga kegagalan bisa direproduksi persis. */
typedef unsigned long long rf_u64;

static rf_u64 rf_rng_state;

static void rf_rng_seed(rf_u64 seed) {
  rf_rng_state = seed + 0x9E3779B97F4A7C15ULL;
}

static rf_u64 rf_rng_next(void) {
  rf_u64 z = (rf_rng_state += 0x9E3779B97F4A7C15ULL);
  z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
  z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
  return z ^ (z >> 31);
}

/* Bilangan acak seragam di [0, bound). */
static int rf_rng_below(int bound) {
  if (bound <= 1) return 0;
  return (int)(rf_rng_next() % (rf_u64)bound);
}

#endif
