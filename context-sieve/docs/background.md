# Latar belakang

Output tool coding agent (log build, test, deploy, respons API) bisa mencapai
puluhan ribu token dan membanjiri jendela konteks. Pendekatan yang dipakai
ContextSieve: output dibersihkan dan diindeks secara lokal, lalu agent hanya
mengambil snippet yang relevan dengan query saat dibutuhkan. Hasilnya konteks
lebih ringkas, biaya token turun, dan sinyal penting tidak tenggelam oleh noise.
