/*
#ifndef RF_SHRINK_H
#define RF_SHRINK_H

#include "sim.h"

static int rf_shrink_attempts;
static int rf_shrink_original_len;

/* Coba hapus potongan urutan pilihan; penghapusan dipertahankan hanya
   bila invariant tetap dilanggar. Granularitas mengecil dari separuh
   urutan sampai satu langkah, seperti delta debugging klasik.
   Hasil akhir adalah contoh gagal yang jauh lebih pendek dan mudah
   dibaca manusia, tetapi tetap mereproduksi bug yang sama. */
static int rf_shrink(int scenario, int actors) {
  int current[RF_MAX_TRACE];
  int len = rf_choices_len;
  int chunk, i, j;
  for (i = 0; i < len; i++) current[i] = rf_choices[i];
  rf_shrink_original_len = len;
  rf_shrink_attempts = 0;

  for (chunk = len / 2; chunk >= 1; chunk /= 2) {
    i = 0;
    while (i < len) {
      int candidate[RF_MAX_TRACE], cand_len = 0;
      int remove = chunk;
      if (i + remove > len) remove = len - i;
      for (j = 0; j < len; j++)
        if (j < i || j >= i + remove) candidate[cand_len++] = current[j];
      rf_shrink_attempts++;
      if (cand_len > 0 &&
          rf_simulate_choices(scenario, actors, candidate, cand_len, 1)) {
        for (j = 0; j < cand_len; j++) current[j] = candidate[j];
        len = cand_len; /* potongan berhasil dibuang, coba lagi di posisi sama */
      } else {
        i += chunk;
      }
    }
  }

  /* Sapuan terakhir satu per satu sampai tidak ada yang bisa dibuang. */
  i = 0;
  while (i < len) {
    int candidate[RF_MAX_TRACE], cand_len = 0;
    for (j = 0; j < len; j++) if (j != i) candidate[cand_len++] = current[j];
    rf_shrink_attempts++;
    if (cand_len > 0 &&
        rf_simulate_choices(scenario, actors, candidate, cand_len, 1)) {
      for (j = 0; j < cand_len; j++) current[j] = candidate[j];
      len = cand_len;
    } else {
      i++;
    }
  }

  for (i = 0; i < len; i++) rf_choices[i] = current[i];
  rf_choices_len = len;
  rf_simulate_choices(scenario, actors, rf_choices, rf_choices_len, 1);
  return len;
}

#endif
