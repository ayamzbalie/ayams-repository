/*
#ifndef RF_SIM_H
#define RF_SIM_H

#include "model.h"
#include "rng.h"

/* Satu baris trace: siapa menjalankan operasi apa, dan state sesudahnya. */
typedef struct {
  int actor, op, value, x, y, z;
} rf_trace_entry;

static rf_trace_entry rf_trace[RF_MAX_TRACE];
static int rf_trace_len;
static int rf_choices[RF_MAX_TRACE]; /* urutan aktor yang dipilih scheduler */
static int rf_choices_len;
static rf_state rf_final_state;

static void rf_record(const rf_state *s, int actor, int op, int value) {
  rf_trace_entry *e;
  if (rf_trace_len >= RF_MAX_TRACE) return;
  e = &rf_trace[rf_trace_len++];
  e->actor = actor; e->op = op; e->value = value;
  e->x = s->x; e->y = s->y; e->z = s->z;
}

/* Jalankan simulasi dari urutan pilihan aktor yang eksplisit.
   Pilihan untuk aktor yang sudah selesai dilewati. Bila complete=1,
   aktor yang belum selesai dituntaskan sekuensial per aktor
   agar invariant selalu dinilai pada state akhir yang utuh.
   Mengembalikan 1 bila invariant dilanggar. */
static int rf_simulate_choices(int scenario, int actors,
                               const int *choices, int n, int complete) {
  rf_state s;
  int i, guard = 0;
  rf_state_init(&s, scenario, actors);
  rf_trace_len = 0;
  for (i = 0; i < n; i++) {
    int actor = choices[i];
    if (actor < 0 || actor >= actors) continue;
    if (rf_actor_done(&s, actor)) continue;
    rf_record(&s, actor, s.pc[actor], 0);
    rf_trace[rf_trace_len - 1].value = rf_step(&s, scenario, actor);
    rf_trace[rf_trace_len - 1].x = s.x;
    rf_trace[rf_trace_len - 1].y = s.y;
    rf_trace[rf_trace_len - 1].z = s.z;
  }
  /* Penuntasan sekuensial per aktor: aktor diselesaikan satu per satu,
     jadi penuntasan sendiri tidak menciptakan race baru. */
  while (complete && !rf_all_done(&s, actors) && guard++ < RF_MAX_TRACE) {
    for (i = 0; i < actors; i++) {
      while (!rf_actor_done(&s, i)) {
      rf_record(&s, i, s.pc[i], 0);
      rf_trace[rf_trace_len - 1].value = rf_step(&s, scenario, i);
      rf_trace[rf_trace_len - 1].x = s.x;
      rf_trace[rf_trace_len - 1].y = s.y;
      rf_trace[rf_trace_len - 1].z = s.z;
      }
    }
  }
  rf_final_state = s;
  return rf_invariant_violated(&s, scenario);
}

/*/* Scheduler deterministik: dari seed, hasilkan urutan pilihan aktor
   (hanya aktor yang belum selesai yang boleh dipilih), lalu jalankan.
   Urutan pilihan disimpan agar bisa di-shrink dan dijadikan token. */
static int rf_simulate_seed(int scenario, int actors, int seed) {
  rf_state probe;
  int i;
  rf_state_init(&probe, scenario, actors);
  rf_rng_seed((rf_u64)(unsigned int)seed);
  rf_choices_len = 0;
  while (!rf_all_done(&probe, actors) && rf_choices_len < RF_MAX_TRACE) {
    int open[RF_MAX_ACTORS], open_count = 0, pick;
    for (i = 0; i < actors; i++)
      if (!rf_actor_done(&probe, i)) open[open_count++] = i;
    pick = open[rf_rng_below(open_count)];
    rf_choices[rf_choices_len++] = pick;
    rf_step(&probe, scenario, pick);
  }
  return rf_simulate_choices(scenario, actors, rf_choices, rf_choices_len, 0);
}

#endif
