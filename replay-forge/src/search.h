/*
#ifndef RF_SEARCH_H
#define RF_SEARCH_H

#include "sim.h"

static int rf_search_fails;
static int rf_search_first_seed; /* -1 bila tidak ada kegagalan */
static int rf_search_runs;

/* Sapu seed [seed_start, seed_start + runs) dan hitung berapa yang
   melanggar invariant. Seed gagal pertama disimpan untuk di-replay. */
static int rf_search(int scenario, int actors, int seed_start, int runs) {
  int i;
  if (runs < 1) runs = 1;
  if (runs > 200000) runs = 200000;
  rf_search_fails = 0;
  rf_search_first_seed = -1;
  rf_search_runs = runs;
  for (i = 0; i < runs; i++) {
    int seed = seed_start + i;
    if (rf_simulate_seed(scenario, actors, seed)) {
      rf_search_fails++;
      if (rf_search_first_seed < 0) rf_search_first_seed = seed;
    }
  }
  return rf_search_fails;
}

#endif
