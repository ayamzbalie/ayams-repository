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
/*