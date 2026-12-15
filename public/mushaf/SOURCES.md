# Data mushaf CintaQuran

Setiap file `NNN.json` adalah satu halaman Mushaf Madinah (604 halaman, 15 baris), Hafs 'an 'Asim.

- **Teks kata (rasm Utsmani, tanda waqaf):** dataset *quran-text* (`@quran.ws/text`), bersumber dari rilis
  KFGQPC "UthmanicHafs v3.0". Lisensi: Creative Commons Attribution 4.0 (lihat `LICENSE-quran-text-CC-BY-4.0.txt`).
- **Tata letak baris (kata mana di baris berapa, posisi kepala surat & basmalah):** data JSON dari
  *quran-qcf4* oleh Mohamad Hajj Rabee, lisensi MIT. Hanya data JSON yang dipakai; font QCF4 tidak ikut.
- **Font:** "KFGQPC HAFS Uthmanic Script" (King Fahd Glorious Quran Printing Complex), dibagikan tanpa diubah
  sesuai lisensinya (lihat `../fonts/LICENSE-KFGQPC-HAFS.txt`).

Format: array 15 baris. Baris `["h", s]` = kepala surat s, `["b", s]` = basmalah surat s,
selain itu array segmen `[ "surat:ayat", kata..., nomorAyat? ]` — angka di akhir segmen = tanda akhir ayat.
Dibuat ulang dengan `node scripts/build_mushaf.mjs <dir quran-qcf4> <dir @quran.ws/text> public/mushaf`.

MIT License (quran-qcf4 JSON data) — Copyright (c) 2026 Mohamad Hajj Rabee.
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright
notice and this permission notice shall be included in all copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
