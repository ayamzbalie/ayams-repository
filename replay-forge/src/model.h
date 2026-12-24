/*
#ifndef RF_MODEL_H
#define RF_MODEL_H

#define RF_MAX_ACTORS 8
#define RF_OPS_PER_ACTOR 4
#define RF_MAX_TRACE 96

#define RF_SCENARIO_TRANSFER 0
#define RF_SCENARIO_INVENTORY 1
#define RF_SCENARIO_COUNTER 2

/* State bersama yang diperebutkan para aktor.
   x, y, z maknanya tergantung skenario:
   - transfer : x = saldo A, y = saldo B, z = total yang harus tetap
   - inventori: x = stok, y = terjual, z = stok awal
   - counter  : x = nilai counter, y = aktor selesai, z = target akhir */
typedef struct {
  int x, y, z;
  int pc[RF_MAX_ACTORS];    /* langkah berikutnya tiap aktor */
  int reg1[RF_MAX_ACTORS];  /* register lokal hasil baca */
  int reg2[RF_MAX_ACTORS];  /* register lokal kedua / hasil cek */
} rf_state;

static void rf_state_init(rf_state *s, int scenario, int actors) {
  int i;
  for (i = 0; i < RF_MAX_ACTORS; i++) {
    s->pc[i] = 0;
    s->reg1[i] = 0;
    s->reg2[i] = 0;
  }
  if (scenario == RF_SCENARIO_TRANSFER) {
    s->x = 100; s->y = 100; s->z = 200;
  } else if (scenario == RF_SCENARIO_INVENTORY) {
    s->x = 5; s->y = 0; s->z = 5;
  } else {
    s->x = 0; s->y = 0; s->z = actors;
  }
}

/*/* Jalankan satu operasi aktor. Mengembalikan nilai yang relevan
   untuk ditampilkan di trace (hasil baca atau nilai yang ditulis).
   Operasi sengaja tidak atomik: baca dan tulis terpisah, di situlah
   race condition bersembunyi. */
static int rf_step(rf_state *s, int scenario, int actor) {
  int op = s->pc[actor];
  int value = 0;
  if (op >= RF_OPS_PER_ACTOR) return 0;
  if (scenario == RF_SCENARIO_TRANSFER) {
    if (op == 0) { s->reg1[actor] = s->x; value = s->x; }
    else if (op == 1) { s->reg2[actor] = s->y; value = s->y; }
    else if (op == 2) { s->x = s->reg1[actor] - 30; value = s->x; }
    else { s->y = s->reg2[actor] + 30; value = s->y; }
  } else if (scenario == RF_SCENARIO_INVENTORY) {
    if (op == 0) { s->reg1[actor] = s->x; value = s->x; }
    else if (op == 1) { s->reg2[actor] = (s->reg1[actor] > 0) ? 1 : 0; value = s->reg2[actor]; }
    else if (op == 2) { if (s->reg2[actor]) s->x = s->reg1[actor] - 1; value = s->x; }
    else { if (s->reg2[actor]) s->y += 1; value = s->y; }
  } else {
    if (op == 0) { s->reg1[actor] = s->x; value = s->x; }
    else if (op == 1) { s->reg1[actor] += 1; value = s->reg1[actor]; }
    else if (op == 2) { s->x = s->reg1[actor]; value = s->x; }
    else { s->y += 1; value = s->y; }
  }
  s->pc[actor] += 1;
  return value;
}

static int rf_actor_done(const rf_state *s, int actor) {
  return s->pc[actor] >= RF_OPS_PER_ACTOR;
}

static int rf_all_done(const rf_state *s, int actors) {
  int i;
  for (i = 0; i < actors; i++) if (!rf_actor_done(s, i)) return 0;
  return 1;
}

/* Invariant yang harus berlaku setelah semua aktor selesai.
   Mengembalikan 1 bila dilanggar. */
static int rf_invariant_violated(const rf_state *s, int scenario) {
  if (scenario == RF_SCENARIO_TRANSFER) return (s->x + s->y) != s->z;
  if (scenario == RF_SCENARIO_INVENTORY)
    return s->y > s->z || s->x < 0 || (s->x + s->y) != s->z;
  return s->x != s->z;
}

#endif
