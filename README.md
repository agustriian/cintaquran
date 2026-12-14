# CintaQuran — Hafalan & Murojaah

Aplikasi web (PWA) untuk membaca Al-Qur'an, setor hafalan pakai suara, dan murojaah sambil main.
Gratis, tanpa iklan. by: agustriian

## Fitur (Fase 1)
- **Beranda**: jadwal 5 waktu sholat, target hafalan harian, streak, "Lanjutkan", ayat hari ini
- **Al-Qur'an**: daftar surat/juz/ditandai, cari surat atau `2:255`, baca dengan latin & terjemahan,
  murottal per ayat (5 qori), ulang ayat ×1/3/5/10, rentang ayat, kecepatan, tandai ayat, terakhir dibaca
- **Setor Hafalan (beta)**: ayat disembunyikan, baca dari hafalan, kata muncul saat benar;
  kata terlewat/salah ditandai merah; mode Tersembunyi / Kata awal / Samar; mode cek manual bila browser tak mendukung suara
- **Hafalanku**: level & XP, progres Juz 30 / semua surat, perlu diulang, sedang dihafal, ubah status per surat
- **Main**: 6 permainan (Sambung, Lengkapi, Puzzle, Tebak Surat/Ayat/Juz) dari hafalanku, Juz 30, juz/surat tertentu, atau acak
- **Jadwal Sholat** (offline, bisa tandai sholat), **Kiblat** (kompas HP), **Profil** (nama, target, lokasi, mode gelap, hari udzur, unduh offline)
- Responsive: navigasi bawah di HP, sidebar di tablet/laptop, baca 2 kolom di laptop
- PWA: bisa di-install ke layar utama, teks Al-Qur'an yang pernah dibuka tersedia offline

## Baru di versi 2.3

- **Mushaf standar 15 baris** (Mushaf Madinah 604 halaman): setiap baris, kata, kepala surat dan basmalah jatuh persis seperti mushaf cetak, dengan font resmi KFGQPC Hafs. Data halaman ada di `public/mushaf` (tidak perlu internet untuk teksnya; sumber & lisensi di `public/mushaf/SOURCES.md`).
- **Blok warna ala Tikrar**: tombol 4 kotak berwarna membagi tiap halaman jadi 4 blok (batas blok di akhir ayat), plus tombol "Ulang blok" untuk memutar murottal satu blok ×1/×3/×5/×10.
- **Game baru: Tebak Arti Surat** (nama surat → arti, dan arti → nama surat).
- Tombol WhatsApp "Lapor masalah" dan "Kirim saran" dihapus dari Profil.

## Baru di versi 2.1
- **Tafsir** Kemenag per ayat (tombol "Tafsir" di setiap ayat)
- **Hafalan terpandu**: Dengar (3/5/7×) → Ikuti → Tutup (cek suara) → Sambung dengan ayat sebelumnya
- **Sambung Ayat Lisan**: syekh membaca satu ayat, kamu menyambung dengan suara, bergantian
- **23 pilihan qori** (equran.id + everyayah.com), termasuk Al-Husary Muallim yang pelan untuk menghafal
- **Dzikir pagi, petang, setelah sholat, doa harian & doa pilihan** dengan penghitung, plus **tasbih digital**
- **Mode Ramadhan**: hitung mundur, imsakiyah, imsak/buka, checklist puasa-tarawih-sedekah-tilawah, target khatam 30 juz
- **Kartu share** ayat & progres (gambar 1080×1350 untuk WA/IG Story)
- **Bantuan & dukungan via WhatsApp** (tanya, lapor masalah, saran, dukung)
- **Ekspor / impor data** (file cadangan .json) karena semua data disimpan di perangkat
- **Ajakan "Pasang sebagai aplikasi"** saat website dibuka (Android/desktop) + panduan untuk iPhone

## Bug lama yang diperbaiki
- Sambung Ayat: ayat terakhir surat tidak lagi "disambung" ke surat berikutnya
- Tebak Nomor Ayat: pilihan tidak lagi melebihi jumlah ayat surat
- Puzzle Ayat: ayat yang terlalu panjang dipotong (maks. 8 kata) supaya bisa dimainkan
- Lengkapi Ayat: pilihan jawaban tidak ada yang kembar

## Menjalankan
```bash
npm install
npm run dev      # mode pengembangan
npm run build    # hasil di folder dist/
npm run preview  # coba hasil build
```
Deploy: unggah ke GitHub lalu import di Vercel (framework: Vite, output: `dist`). Router memakai hash (`#/`), jadi tidak perlu pengaturan rewrite.

## Catatan teknis
- Data: API equran.id v2 (teks & terjemahan Kemenag RI, audio). Dicache oleh service worker.
- Pengenalan suara: Web Speech API bawaan browser (Chrome/Edge, butuh internet; Chrome mengirim audio ke server Google).
  Fase 2: model khusus Qur'an `tarteel-ai/whisper-base-ar-quran` yang berjalan di perangkat.
- Jadwal sholat: library `adhan` (Subuh 20°, Isya 18°, ihtiyat 2 menit), bisa beda 1–2 menit dari jadwal resmi Kemenag.
- Progres disimpan di localStorage perangkat (belum ada akun). Gunakan Ekspor/Impor di Profil untuk pindah perangkat.
- Teks dzikir & doa: dataset Dua & Dhikr oleh fitrahive (lisensi MIT), lengkap dengan rujukan hadits.
- Audio qori tambahan: everyayah.com.

## Struktur
```
src/
  App.tsx              router
  components/          Layout (nav bawah/sidebar), Icon (ikon ilustrasi), ui
  lib/                 quran (API, juz, normalisasi Arab), store (progres), game, speech, prayer, hooks
  pages/               Home, QuranList, QuranRead, Setor, SetorRun, Hafalanku, GameHub, GamePlay, Sholat, Kiblat, Profil
```
