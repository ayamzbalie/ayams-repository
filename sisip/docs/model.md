# Model mesin Sisip

Siklus berjalan dalam urutan: writeback, retire, issue, dispatch/rename,
fetch. Instruksi yang di-fetch pada siklus n paling cepat di-dispatch pada
siklus n+1, dan yang selesai pada siklus n paling cepat pensiun pada n+1.

- Rename: register tujuan mendapat register fisik baru; ketergantungan nama
  WAW/WAR hilang, RAW tetap lewat register fisik produsen.
- Reservation station: instruksi issue begitu semua operand siap dan unitnya
  bebas. Unit: ALU x2, MUL x1, MEM x1, cabang x1.
- LOAD menunggu STORE yang lebih tua di ROB selesai, lalu menerima forwarding
  bila alamatnya sama. STORE baru menulis memori saat retire.
- Cabang diprediksi saat fetch (2-bit per pc, atau selalu/tidak pernah
  lompat). Salah prediksi membuang semua instruksi yang lebih muda,
  memulihkan peta rename dari snapshot cabang, dan fetch ulang.
- Baseline in-order: mesin skalar satu instruksi per siklus dengan latensi
  yang sama, issue berurutan, ditambah fetch/decode di awal dan
  writeback/retire di akhir.

Penyederhanaan yang disengaja: tidak ada cache instruksi, TLB, atau
spekulasi memori; alamat LOAD/STORE dihitung saat issue; register fisik
tidak pernah habis (63 slot, dipakai ulang setelah retire).
