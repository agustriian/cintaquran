// Mushaf Madinah 15 baris, tata letak cetakan 1405 H (KFGQPC V1) — sama dengan mushaf cetak
// yang umum di Indonesia dan aplikasi Quran Best. Tiap halaman memakai font glyph KFGQPC V1 sendiri
// (public/qpc1/pNNN.woff2), jadi bentuk huruf & letak kata persis seperti cetakan.
// Data per halaman di public/mushaf (lihat public/mushaf/SOURCES.md).
export const TOTAL_PAGES = 604;
const BASE = import.meta.env.BASE_URL;

export interface PageWord {
  g: string; // glyph (font halaman)
  t: string; // teks Utsmani (untuk pencocokan suara)
  pos: number; // posisi kata dalam ayat (1..)
  id: string; // "s:a:pos"
}
export interface Seg {
  key: string; // "2:255"
  surah: number;
  ayah: number;
  words: PageWord[];
  end: string | null; // glyph tanda akhir ayat (jika ayat selesai di baris ini)
}
export type PageLine = { type: 'header'; surah: number } | { type: 'basmalah'; surah: number } | { type: 'text'; segs: Seg[] };

/** Ayat yang muncul di halaman (audio, aksi ayat, terakhir dibaca). */
export interface PageAyah {
  key: string;
  surah: number;
  ayah: number;
  surahLatin: string;
  surahName: string;
  surahAyahs: number;
  juz: number;
  page: number;
  text: string; // potongan ayat di halaman ini (teks Utsmani)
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
  bsml: string; // glyph basmalah (font QPC1BSML)
}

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

const pad = (n: number) => String(n).padStart(3, '0');

// ---------- font per halaman ----------
const fontP = new Map<number, Promise<void>>();
export const pageFont = (p: number) => `qpc1-p${pad(p)}`;
export function loadPageFont(p: number): Promise<void> {
  let f = fontP.get(p);
  if (!f) {
    if (typeof FontFace === 'undefined') return Promise.resolve();
    const ff = new FontFace(pageFont(p), `url(${BASE}qpc1/p${pad(p)}.woff2) format('woff2')`, { display: 'block' });
    f = ff
      .load()
      .then((x) => {
        document.fonts.add(x);
      })
      .catch((e) => {
        fontP.delete(p);
        throw e;
      });
    fontP.set(p, f);
  }
  return f;
}
let bsmlP: Promise<void> | null = null;
export function loadBasmalahFont(): Promise<void> {
  if (!bsmlP) {
    if (typeof FontFace === 'undefined') return Promise.resolve();
    const ff = new FontFace('qpc1-bsml', `url(${BASE}qpc1/QPC1BSML.ttf) format('truetype')`, { display: 'block' });
    bsmlP = ff
      .load()
      .then((x) => {
        document.fonts.add(x);
      })
      .catch(() => {
        bsmlP = null;
      });
  }
  return bsmlP;
}

// ---------- data halaman ----------
type RawWord = [string, string, number] | ['e', string];
type RawLine = ['h' | 'b', number] | (string | RawWord)[][];

const cache = new Map<number, MushafPageData>();
const pending = new Map<number, Promise<MushafPageData>>();

export function fetchPage(page: number): Promise<MushafPageData> {
  const c = cache.get(page);
  if (c) return Promise.resolve(c);
  let p = pending.get(page);
  if (!p) {
    p = Promise.all([
      fetchMeta(),
      fetch(`${BASE}mushaf/${pad(page)}.json`).then((r) => {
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
            segs: (l as (string | RawWord)[][]).map((s) => {
              const key = s[0] as string;
              const [surah, ayah] = key.split(':').map(Number);
              const words: PageWord[] = [];
              let end: string | null = null;
              (s.slice(1) as RawWord[]).forEach((w) => {
                if (w[0] === 'e') end = w[1];
                else words.push({ g: w[0], t: w[1], pos: w[2] as number, id: `${key}:${w[2]}` });
              });
              return { key, surah, ayah, words, end };
            }),
          };
        });
        const map = new Map<string, PageAyah>();
        lines.forEach((l) => {
          if (l.type !== 'text') return;
          l.segs.forEach((s) => {
            const txt = s.words.map((w) => w.t).join(' ');
            const a = map.get(s.key);
            if (a) a.text += (a.text && txt ? ' ' : '') + txt;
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
                text: txt,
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
export const basmalahGlyph = () => meta?.bsml ?? '';

/** Halaman tempat ayat tertentu berada (awal ayat). */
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

/** Semua halaman yang memuat ayat from..to suatu surat. */
export async function pagesFor(surah: number, from: number, to: number): Promise<number[]> {
  const a = await pageOf(surah, from);
  const b = await pageOf(surah, to);
  const out: number[] = [];
  for (let p = a; p <= b; p++) out.push(p);
  // ayat bisa berlanjut ke halaman berikutnya
  if (b < TOTAL_PAGES) {
    const d = await fetchPage(b);
    const last = d.ayahs[d.ayahs.length - 1];
    if (last && last.surah === surah && last.ayah === to) {
      const nx = await fetchPage(b + 1);
      if (nx.ayahs[0]?.key === `${surah}:${to}`) out.push(b + 1);
    }
  }
  return out;
}

/** Nomor ayat dengan angka Arab untuk font Hafs (dipakai di lembar terjemah). */
export const ayahEnd = (n: number) => '۝' + String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/** Blok warna ala mushaf Tikrar (cadangan bila halaman hanya berisi 1 ayat). */
export const TIKRAR_BLOCKS = [
  [1, 4],
  [5, 8],
  [9, 11],
  [12, 15],
] as const;
