window.SISIP_PRESETS = [
  {
    id: "ilp", name: "Ledakan ILP",
    code: [
      "# Enam nilai awal independen, lalu pohon penjumlahan.",
      "ADDI r1, r0, 2", "ADDI r2, r0, 3", "ADDI r3, r0, 4",
      "ADDI r4, r0, 5", "ADDI r5, r0, 6", "ADDI r6, r0, 7",
      "MUL r7, r1, r2", "MUL r8, r3, r4", "ADD r9, r5, r6",
      "ADD r10, r7, r8", "ADD r11, r9, r10", "",
    ].join("\n"),
    challenge: "Capai IPC minimal 0,70 tanpa mengubah hasil akhir r11 = 39. Lebar fetch dan retire boleh diubah.",
    goal: { metric: "ipc", op: ">=", target: 0.70, label: "IPC" },
  },
  {
    id: "rantai", name: "Rantai RAW",
    code: [
      "# Tiap ADD menunggu hasil ADD sebelumnya: tidak ada yang bisa menyela.",
      "ADDI r1, r0, 1",
      "ADD r1, r1, r1", "ADD r1, r1, r1", "ADD r1, r1, r1", "ADD r1, r1, r1",
      "ADD r1, r1, r1", "ADD r1, r1, r1", "ADD r1, r1, r1", "",
    ].join("\n"),
    challenge: "Tulis ulang programnya memakai register berbeda-beda agar selesai dalam 10 siklus atau kurang, hasil akhir tetap 128 di salah satu register.",
    goal: { metric: "cycles", op: "<=", target: 10, label: "siklus" },
  },
  {
    id: "load", name: "LOAD lambat",
    code: [
      "# ADD r3 menunggu LOAD, tetapi rantai r4-r7 tidak ikut menunggu.",
      "ADDI r2, r0, 16", "LOAD r1, [r2+0]", "ADD r3, r1, r1",
      "ADDI r4, r0, 9", "ADD r5, r4, r4", "ADD r6, r5, r5", "ADD r7, r6, r6", "",
    ].join("\n"),
    challenge: "Nyalakan cache miss, lalu susun ulang instruksi agar totalnya 18 siklus atau kurang.",
    goal: { metric: "cycles", op: "<=", target: 18, label: "siklus" },
  },
  {
    id: "loop", name: "Loop dan prediksi",
    code: [
      "# Loop 8 kali. Prediktor 2-bit salah di awal dan di akhir loop.",
      "ADDI r1, r0, 0", "ADDI r2, r0, 8",
      "loop: ADD r1, r1, r2", "ADDI r2, r2, -1", "BNE r2, r0, loop",
      "ADD r3, r1, r0", "",
    ].join("\n"),
    challenge: "Turunkan salah prediksi menjadi 1 atau kurang. Petunjuk: prediktor bukan satu-satunya yang bisa diubah, struktur loop juga.",
    goal: { metric: "mispredicts", op: "<=", target: 1, label: "salah prediksi" },
  },
  {
    id: "rob", name: "ROB penuh",
    code: [
      "# LOAD lambat di kepala ROB menahan retire belasan instruksi selesai.",
      "ADDI r2, r0, 32", "LOAD r1, [r2+0]",
      "ADDI r3, r0, 0", "ADDI r4, r0, 1", "ADDI r5, r0, 2", "ADDI r6, r0, 3",
      "ADDI r7, r0, 4", "ADDI r8, r0, 5", "ADDI r9, r0, 6", "ADDI r10, r0, 7",
      "ADDI r3, r0, 8", "ADDI r4, r0, 9", "ADDI r5, r0, 10", "ADDI r6, r0, 11",
      "ADDI r7, r0, 12", "ADDI r8, r0, 13", "ADD r11, r1, r1", "",
    ].join("\n"),
    challenge: "Dengan cache miss menyala, capai IPC minimal 0,80. Ukuran ROB dan RS adalah tuasnya.",
    goal: { metric: "ipc", op: ">=", target: 0.80, label: "IPC" },
  },
];
