/*
/* ReplayForge core: seluruh logika simulasi deterministik, pencarian
   seed, invariant, dan shrinking tinggal di C. JavaScript hanya
   menggambar antarmuka dan meneruskan masukan pengguna. */
#include "search.h"
#include "shrink.h"

#define RF_EXPORT __attribute__((visibility("default")))

RF_EXPORT int rf_version(void) { return 100; }

RF_EXPORT int rf_run_search(int scenario, int actors, int seed_start, int runs) {
  return rf_search(scenario, actors, seed_start, runs);
}
RF_EXPORT int rf_search_fail_count(void) { return rf_search_fails; }
RF_EXPORT int rf_search_first_fail_seed(void) { return rf_search_first_seed; }
RF_EXPORT int rf_search_run_count(void) { return rf_search_runs; }

/* Muat satu seed dan hasilkan trace-nya. 1 bila invariant dilanggar. */
RF_EXPORT int rf_load_seed(int scenario, int actors, int seed) {
  return rf_simulate_seed(scenario, actors, seed);
}

/* Perkecil trace gagal yang sedang dimuat. Mengembalikan panjang baru. */
RF_EXPORT int rf_run_shrink(int scenario, int actors) {
  return rf_shrink(scenario, actors);
}
RF_EXPORT int rf_shrink_attempt_count(void) { return rf_shrink_attempts; }
RF_EXPORT int rf_shrink_original_length(void) { return rf_shrink_original_len; }

RF_EXPORT int rf_get_trace_len(void) { return rf_trace_len; }
/* field: 0 aktor, 1 operasi, 2 nilai, 3 x, 4 y, 5 z */
RF_EXPORT int rf_get_trace_field(int index, int field) {
  rf_trace_entry *e;
  if (index < 0 || index >= rf_trace_len) return 0;
  e = &rf_trace[index];
  if (field == 0) return e->actor;
  if (field == 1) return e->op;
  if (field == 2) return e->value;
  if (field == 3) return e->x;
  if (field == 4) return e->y;
  return e->z;
}

RF_EXPORT int rf_get_choices_len(void) { return rf_choices_len; }
RF_EXPORT int rf_get_choice(int index) {
  if (index < 0 || index >= rf_choices_len) return -1;
  return rf_choices[index];
}

/* Impor token: tulis pilihan satu per satu, lalu jalankan. */
static int rf_import_choices[RF_MAX_TRACE];
RF_EXPORT void rf_set_choice(int index, int actor) {
  if (index >= 0 && index < RF_MAX_TRACE) rf_import_choices[index] = actor;
}
RF_EXPORT int rf_run_choices(int scenario, int actors, int n) {
  int i;
  if (n > RF_MAX_TRACE) n = RF_MAX_TRACE;
  for (i = 0; i < n; i++) rf_choices[i] = rf_import_choices[i];
  rf_choices_len = n;
  return rf_simulate_choices(scenario, actors, rf_choices, n, 1);
}

RF_EXPORT int rf_final_x(void) { return rf_final_state.x; }
RF_EXPORT int rf_final_y(void) { return rf_final_state.y; }
RF_EXPORT int rf_final_z(void) { return rf_final_state.z; }
