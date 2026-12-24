/*
/* Tes native inti C: gcc -O2 -Wall -o /tmp/test_core tests/test_core.c && /tmp/test_core */
#include <stdio.h>
#include "../src/search.h"
#include "../src/shrink.h"

static int failures = 0;
#define CHECK(cond, msg) do { \
  if (!(cond)) { printf("GAGAL: %s\n", msg); failures++; } \
  else printf("ok: %s\n", msg); \
} while (0)

int main(void) {
  /* Determinisme: seed sama, hasil dan trace sama persis. */
  int a = rf_simulate_seed(0, 3, 42);
  int len_a = rf_trace_len, x_a = rf_final_state.x, y_a = rf_final_state.y;
  int b = rf_simulate_seed(0, 3, 42);
  CHECK(a == b && rf_trace_len == len_a &&
        rf_final_state.x == x_a && rf_final_state.y == y_a,
        "seed sama menghasilkan jadwal dan state yang sama");
/*  /* Jadwal sekuensial murni (aktor dituntaskan satu per satu) aman. */
  {
    int seq[12] = {0,0,0,0, 1,1,1,1, 2,2,2,2};
    CHECK(rf_simulate_choices(0, 3, seq, 12, 0) == 0,
          "transfer sekuensial menjaga total saldo");
    CHECK(rf_simulate_choices(1, 3, seq, 12, 0) == 0,
          "pembelian sekuensial menjaga stok");
    CHECK(rf_simulate_choices(2, 3, seq, 12, 0) == 0,
          "counter sekuensial mencapai target");
  }
/*  /* Interleaving klasik: semua membaca sebelum ada yang menulis. */
  {
    int race[12] = {0,1,2, 0,1,2, 0,1,2, 0,1,2};
    int stale[8] = {0,1, 0,0,0, 1,1,1}; /* aktor 1 menulis dari bacaan basi */
    CHECK(rf_simulate_choices(0, 2, stale, 8, 0) == 1,
          "transfer bersamaan melanggar total saldo");
    CHECK(rf_simulate_choices(2, 3, race, 12, 0) == 1,
          "counter bersamaan kehilangan kenaikan");
    CHECK(rf_final_state.x == 1, "tiga kenaikan bersamaan menghasilkan counter 1");
  }
/*  /* Pencarian menyapu seed dan menemukan kegagalan pertama. */
  {
    int fails = rf_search(0, 3, 1, 2000);
    CHECK(fails > 0 && rf_search_first_seed > 0,
          "pencarian transfer menemukan seed gagal");
    CHECK(rf_simulate_seed(0, 3, rf_search_first_seed) == 1,
          "seed gagal pertama benar-benar melanggar saat diputar ulang");
  }
/*  /* Shrinking: lebih pendek atau sama, dan tetap melanggar. */
  {
    int before, after;
    rf_search(0, 4, 1, 2000);
    rf_simulate_seed(0, 4, rf_search_first_seed);
    before = rf_choices_len;
    after = rf_shrink(0, 4);
    CHECK(after <= before, "hasil shrink tidak lebih panjang dari aslinya");
    CHECK(rf_invariant_violated(&rf_final_state, 0) == 1,
          "hasil shrink tetap melanggar invariant");
    CHECK(after < before, "trace transfer 4 aktor benar-benar menyusut");
  }
  printf(failures ? "\n%d tes gagal\n" : "\nsemua tes lulus\n", failures);
  return failures ? 1 : 0;
}
