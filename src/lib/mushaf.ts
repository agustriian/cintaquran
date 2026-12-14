// Mushaf Madinah standar: 604 halaman, 15 baris, baris & kata persis seperti mushaf cetak.
// Data per halaman ada di /public/mushaf (lihat public/mushaf/SOURCES.md), font KFGQPC Hafs di /public/fonts.
export const TOTAL_PAGES = 604;
const BASE = import.meta.env.BASE_URL;

export interface Seg {
  key: string; // "2:255"
  surah: number;
  ayah: number;
  words: string[];
  end: boolean; // ayat selesai di baris ini (ada tanda ۝)
}
export type PageLine = { type: 'header'; surah: number } | { type: 'basmalah'; surah: number } | { type: 'text'; segs: Seg[] };

/** Ayat yang muncul di halaman (dipakai untuk audio, aksi ayat, terakhir dibaca). */
export interface PageAyah {
  key: string;
  surah: number;
  ayah: number;
  surahLatin: string;
  surahName: string;
  surahAyahs: number;
  juz: number;
  page: number;
  text: string; // potongan ayat di halaman ini
}

export interface MushafPageData {
  page: number;
  juz: number;
  lines: PageLine[];
  ayahs: PageAyah[];
}

interface Meta {
  pages: [number, number, number][]; // [surat, ayat, juz] awal halaman
  surahs: [string, number][]; // [nama Arab, jumlah ayat]
  basmalah: string[];
}

// nama latin dipakai untuk label (tanpa menunggu API)
export const SURAH_LATIN = [
  'Al-Fatihah', 'Al-Baqarah', "Ali 'Imran", "An-Nisa'", "Al-Ma'idah", "Al-An'am", "Al-A'raf", 'Al-Anfal', 'At-Taubah', 'Yunus', 'Hud', 'Yusuf', "Ar-Ra'd", 'Ibrahim', 'Al-Hijr', 'An-Nahl', "Al-Isra'", 'Al-Kahf', 'Maryam', 'Taha', "Al-Anbiya'", 'Al-Hajj', "Al-Mu'minun", 'An-Nur', 'Al-Furqan', "Asy-Syu'ara'", 'An-Naml', 'Al-Qasas', "Al-'Ankabut", 'Ar-Rum', 'Luqman', 'As-Sajdah', 'Al-Ahzab', "Saba'", 'Fatir', 'Yasin', 'As-Saffat', 'Sad', 'Az-Zumar', 'Gafir', 'Fussilat', 'Asy-Syura', 'Az-Zukhruf', 'Ad-Dukhan', 'Al-Jasiyah', 'Al-Ahqaf', 'Muhammad', 'Al-Fath', 'Al-Hujurat', 'Qaf', 'Az-Zariyat', 'At-Tur', 'An-Najm', 'Al-Qamar', 'Ar-Rahman', "Al-Waqi'ah", 'Al-Hadid', 'Al-Mujadilah', 'Al-Hasyr', 'Al-Mumtahanah', 'As-Saff', "Al-Jumu'ah", 'Al-Munafiqun', 'At-Tagabun', 'At-Talaq', 'At-Tahrim', 'Al-Mulk', 'Al-Qalam', 'Al-Haqqah', "Al-Ma'arij", 'Nuh', 'Al-Jinn', 'Al-Muzzammil', 'Al-Muddassir', 'Al-Qiyamah', 'Al-Insan', 'Al-Mursalat', "An-Naba'", "An-Nazi'at", "'Abasa", 'At-Takwir', 'Al-Infitar', 'Al-Mutaffifin', 'Al-Insyiqaq', 'Al-Buruj', 'At-Tariq', "Al-A'la", 'Al-Gasyiyah', 'Al-Fajr', 'Al-Balad', 'Asy-Syams', 'Al-Lail', 'Ad-Duha', 'Al-Insyirah', 'At-Tin', "Al-'Alaq", 'Al-Qadr', 'Al-Bayyinah', 'Az-Zalzalah', "Al-'Adiyat", "Al-Qari'ah", 'At-Takasur', "Al-'Asr", 'Al-Humazah', 'Al-Fil', 'Quraisy', "Al-Ma'un", 'Al-Kausar', 'Al-Kafirun', 'An-Nasr', 'Al-Lahab', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas',
];

let meta: Meta | null = null;
let metaP: Promise<Meta> | null = null;
export function fetchMeta(): Promise<Meta> {
  if (meta) return Promise.resolve(meta);
  if (!metaP)
    metaP = fetch(`${BASE}mushaf/meta.json`)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((m: Meta) => (meta = m))
      .catch((e) => {
        metaP = null;
        throw e;
      });
  return metaP;
}

type RawLine = ['h' | 'b', number] | (string | number)[][];

const cache = new Map<number, MushafPageData>();
const pending = new Map<number, Promise<MushafPageData>>();

export function fetchPage(page: number): Promise<MushafPageData> {
  const c = cache.get(page);
  if (c) return Promise.resolve(c);
  let p = pending.get(page);
  if (!p) {
    p = Promise.all([
      fetchMeta(),
      fetch(`${BASE}mushaf/${String(page).padStart(3, '0')}.json`).then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json() as Promise<RawLine[]>;
      }),
    ])
      .then(([m, raw]) => {
        const juz = m.pages[page - 1][2];
        const lines: PageLine[] = raw.map((l) => {
          if (l[0] === 'h') return { type: 'header', surah: l[1] as number };
          if (l[0] === 'b') return { type: 'basmalah', surah: l[1] as number };
          return {
            type: 'text',
            segs: (l as (string | number)[][]).map((s) => {
              const key = s[0] as string;
              const [surah, ayah] = key.split(':').map(Number);
              const last = s[s.length - 1];
              return { key, surah, ayah, words: s.slice(1).filter((x) => typeof x === 'string') as string[], end: typeof last === 'number' };
            }),
          };
        });
        const map = new Map<string, PageAyah>();
        lines.forEach((l) => {
          if (l.type !== 'text') return;
          l.segs.forEach((s) => {
            const a = map.get(s.key);
            if (a) a.text += ' ' + s.words.join(' ');
            else
              map.set(s.key, {
                key: s.key,
                surah: s.surah,
                ayah: s.ayah,
                surahLatin: SURAH_LATIN[s.surah - 1],
                surahName: m.surahs[s.surah - 1][0],
                surahAyahs: m.surahs[s.surah - 1][1],
                juz,
                page,
                text: s.words.join(' '),
              });
          });
        });
        const d: MushafPageData = { page, juz, lines, ayahs: [...map.values()] };
        cache.set(page, d);
        return d;
      })
      .catch((e) => {
        pending.delete(page);
        throw e;
      });
    pending.set(page, p);
  }
  return p;
}

export const surahArabic = (s: number) => meta?.surahs[s - 1]?.[0] ?? '';
export const basmalahWords = () => meta?.basmalah ?? ['بِسۡمِ', 'ٱللَّهِ', 'ٱلرَّحۡمَٰنِ', 'ٱلرَّحِيمِ'];

/** Halaman tempat ayat tertentu berada. */
export async function pageOf(surah: number, ayah = 1): Promise<number> {
  const m = await fetchMeta();
  let page = 1;
  for (let i = 0; i < m.pages.length; i++) {
    const [s, a] = m.pages[i];
    if (s < surah || (s === surah && a <= ayah)) page = i + 1;
    else break;
  }
  return page;
}

/** Nomor ayat dengan angka Arab untuk tanda ۝ (font KFGQPC menggambarnya sebagai bulatan berhias). */
export const ayahEnd = (n: number) => '۝' + String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** Blok warna ala mushaf Tikrar: 15 baris dibagi 4 blok. */
export const TIKRAR_BLOCKS = [
  [1, 4],
  [5, 8],
  [9, 11],
  [12, 15],
] as const;
export const blockOfLine = (line: number) => TIKRAR_BLOCKS.findIndex(([a, b]) => line >= a && line <= b);
