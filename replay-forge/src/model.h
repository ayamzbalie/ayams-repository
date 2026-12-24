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

/*