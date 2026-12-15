# Data mushaf CintaQuran

Mushaf Madinah 15 baris, **tata letak cetakan 1405 H (KFGQPC V1)**, Hafs 'an 'Asim. Ini tata letak yang sama
dengan mushaf cetak Madinah yang banyak beredar di Indonesia dan aplikasi seperti Quran Best: setiap halaman,
baris, kata, kepala surat dan basmalah berada di tempat yang sama.

- **Tata letak & kata per baris:** dataset `zonetecde/mushaf-layout` (branch `v2`, folder `mushaf/QPC1`,
  ISC), yang diambil dari data Quran.com (`v1_page` / `line_v1`, glyph `code_v1`).
- **Font halaman (`/qpc1/pNNN.woff2`) & font basmalah (`/qpc1/QPC1BSML.ttf`):** font mushaf King Fahd Glorious
  Qur'an Printing Complex (KFGQPC V1, "QCF_P001–604"), disalin tanpa diubah dari dataset di atas.
  Hak cipta: King Fahad Complex. Lihat https://github.com/nuqayah/qpc-fonts untuk rujukan lisensi KFGQPC.
- **Nama surat Arab & font Hafs** (kepala surat, lembar terjemah): dataset *quran-text* (`@quran.ws/text`,
  CC BY 4.0, lihat `LICENSE-quran-text-CC-BY-4.0.txt`) dan font KFGQPC HAFS Uthmanic Script (`../fonts`).

Format `NNN.json`: array baris. `["h", s]` = kepala surat s, `["b", s]` = basmalah surat s, selain itu array
segmen `["surat:ayat", [glyph, teks, posisi], ..., ["e", glyph]]` — `["e", …]` = tanda akhir ayat.
Dibuat ulang dengan `node scripts/build_mushaf.mjs <dir mushaf-layout> <dir @quran.ws/text> public/mushaf`.
