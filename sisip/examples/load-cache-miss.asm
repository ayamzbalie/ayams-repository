# Nyalakan cache miss: ADD r3 menunggu 12 siklus,
# rantai r4-r7 tetap jalan menyela.
ADDI r2, r0, 16
LOAD r1, [r2+0]
ADD r3, r1, r1
ADDI r4, r0, 9
ADD r5, r4, r4
ADD r6, r5, r5
ADD r7, r6, r6
