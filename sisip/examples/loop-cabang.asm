# Loop lima kali: prediktor 2-bit belajar setelah iterasi pertama.
ADDI r1, r0, 0
ADDI r2, r0, 5
loop: ADD r1, r1, r2
ADDI r2, r2, -1
BNE r2, r0, loop
ADD r3, r1, r0
