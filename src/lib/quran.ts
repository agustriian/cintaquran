// Data Al-Qur'an dari API equran.id (teks Kemenag, terjemahan, latin, audio).
// Hasil disimpan di memori + Cache Storage (lewat service worker) supaya bisa dibuka offline.

export interface Surah {
  nomor: number;
  nama: string;
  namaLatin: string;
  jumlahAyat: number;
  tempatTurun: string;
  arti: string;
  audioFull: Record<string, string>;
}

export interface Ayat {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
  audio: Record<string, string>;
}

export interface SurahDetail extends Surah {
  ayat: Ayat[];
}

const API = 'https://equran.id/api/v2';

export const QORI: { id: string; name: string }[] = [
  { id: '05', name: 'Misyari Rasyid Al-Afasi' },
  { id: '03', name: 'Abdurrahman as-Sudais' },
  { id: '01', name: 'Abdullah Al-Juhany' },
  { id: '02', name: 'Abdul Muhsin Al-Qasim' },
  { id: '04', name: 'Ibrahim Al-Dossari' },
];

let surahListCache: Surah[] | null = null;
let surahListPromise: Promise<Surah[]> | null = null;
const detailCache = new Map<number, SurahDetail>();
const detailPromises = new Map<number, Promise<SurahDetail>>();

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  return j.data;
}

export function fetchSurahList(): Promise<Surah[]> {
  if (surahListCache) return Promise.resolve(surahListCache);
  if (!surahListPromise) {
    surahListPromise = getJson(`${API}/surat`)
      .then((d: Surah[]) => {
        surahListCache = d;
        return d;
      })
      .catch((e) => {
        surahListPromise = null;
        throw e;
      });
  }
  return surahListPromise;
}

export function fetchSurah(nomor: number): Promise<SurahDetail> {
  const c = detailCache.get(nomor);
  if (c) return Promise.resolve(c);
  let p = detailPromises.get(nomor);
  if (!p) {
    p = getJson(`${API}/surat/${nomor}`)
      .then((d: SurahDetail) => {
        detailCache.set(nomor, d);
        return d;
      })
      .catch((e) => {
        detailPromises.delete(nomor);
        throw e;
      });
    detailPromises.set(nomor, p);
  }
  return p;
}

// Awal tiap juz: [nomor surat, nomor ayat]
export const JUZ_START: [number, number][] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 83], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

export function juzOf(surah: number, ayah: number): number {
  let juz = 1;
  for (let i = 0; i < JUZ_START.length; i++) {
    const [s, a] = JUZ_START[i];
    if (surah > s || (surah === s && ayah >= a)) juz = i + 1;
    else break;
  }
  return juz;
}

/** Daftar nomor surat yang (sebagian) ada di juz tertentu. */
export function surahsInJuz(juz: number): number[] {
  const [s1] = JUZ_START[juz - 1];
  const next = JUZ_START[juz];
  const out: number[] = [];
  const last = next ? (next[1] === 1 ? next[0] - 1 : next[0]) : 114;
  for (let s = s1; s <= last; s++) out.push(s);
  return out;
}

export const JUZ30 = Array.from({ length: 37 }, (_, i) => 78 + i);

// ---------- Normalisasi teks Arab (untuk mencocokkan suara & jawaban) ----------
const HARAKAT = /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]/g;

export function normalizeArabic(s: string): string {
  return s
    .replace(HARAKAT, '')
    .replace(/[آأإٱٲٳ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/[^ء-ي\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function arabicWords(s: string): string[] {
  return s.split(/\s+/).filter((w) => normalizeArabic(w).length > 0);
}

export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}

export function toArabicNumber(n: number): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}
