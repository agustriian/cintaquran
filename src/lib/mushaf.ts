// Data mushaf per halaman (Mushaf Madinah 604 halaman, rasm Utsmani) dari api.alquran.cloud.
import { normalizeArabic } from './quran';

const API = 'https://api.alquran.cloud/v1';
export const TOTAL_PAGES = 604;

export interface PageAyah {
  number: number; // nomor global 1..6236
  text: string;
  surah: number;
  surahName: string; // nama Arab
  surahLatin: string;
  surahAyahs: number;
  ayah: number;
  juz: number;
  page: number;
  sajda: boolean;
  bismillahStripped: boolean;
}

interface RawAyah {
  number: number;
  text: string;
  surah: { number: number; name: string; englishName: string; numberOfAyahs: number };
  numberInSurah: number;
  juz: number;
  page: number;
  sajda: boolean | object;
}

const pageCache = new Map<number, PageAyah[]>();
const pagePromises = new Map<number, Promise<PageAyah[]>>();

const BISMILLAH = 'بسم الله الرحمن الرحيم';

/** alquran.cloud menyertakan basmalah di awal ayat 1 setiap surat; dipisahkan agar tampil sebagai kepala surat. */
function stripBismillah(text: string, surah: number, ayah: number) {
  if (ayah !== 1 || surah === 1 || surah === 9) return { text, stripped: false };
  const words = text.split(/\s+/);
  if (normalizeArabic(words.slice(0, 4).join(' ')) === BISMILLAH) return { text: words.slice(4).join(' '), stripped: true };
  return { text, stripped: false };
}

export function fetchPage(page: number): Promise<PageAyah[]> {
  const c = pageCache.get(page);
  if (c) return Promise.resolve(c);
  let p = pagePromises.get(page);
  if (!p) {
    p = fetch(`${API}/page/${page}/quran-uthmani`)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((j) => {
        const list: PageAyah[] = (j.data.ayahs as RawAyah[]).map((a) => {
          const s = stripBismillah(a.text, a.surah.number, a.numberInSurah);
          return {
            number: a.number,
            text: s.text,
            surah: a.surah.number,
            surahName: a.surah.name,
            surahLatin: a.surah.englishName,
            surahAyahs: a.surah.numberOfAyahs,
            ayah: a.numberInSurah,
            juz: a.juz,
            page: a.page,
            sajda: !!a.sajda,
            bismillahStripped: s.stripped,
          };
        });
        pageCache.set(page, list);
        return list;
      })
      .catch((e) => {
        pagePromises.delete(page);
        throw e;
      });
    pagePromises.set(page, p);
  }
  return p;
}

// ---------- Peta halaman: [surat, ayat] awal setiap halaman ----------
let pageRefs: [number, number][] | null = null;
let metaPromise: Promise<[number, number][]> | null = null;

export function fetchPageRefs(): Promise<[number, number][]> {
  if (pageRefs) return Promise.resolve(pageRefs);
  if (!metaPromise)
    metaPromise = fetch(`${API}/meta`)
      .then((r) => r.json())
      .then((j) => {
        const refs = (j.data.pages.references as { surah: number; ayah: number }[]).map((x) => [x.surah, x.ayah] as [number, number]);
        pageRefs = refs;
        return refs;
      })
      .catch((e) => {
        metaPromise = null;
        throw e;
      });
  return metaPromise;
}

/** Halaman tempat ayat tertentu berada. */
export async function pageOf(surah: number, ayah = 1): Promise<number> {
  const refs = await fetchPageRefs();
  let page = 1;
  for (let i = 0; i < refs.length; i++) {
    const [s, a] = refs[i];
    if (s < surah || (s === surah && a <= ayah)) page = i + 1;
    else break;
  }
  return page;
}
