import { arabicWords, fetchSurah, fetchSurahList, juzOf, normalizeArabic, surahsInJuz, type Surah } from './quran';

export const GAME_TYPES = [
  { id: 'sambung_ayat', name: 'Sambung Ayat', icon: 'quran', tint: 'bg-teal-soft', desc: 'Pilih ayat sesudahnya' },
  { id: 'lengkapi_ayat', name: 'Lengkapi Ayat', icon: 'puzzle', tint: 'bg-sun-soft', desc: 'Isi kata yang hilang' },
  { id: 'puzzle_ayat', name: 'Puzzle Ayat', icon: 'layers', tint: 'bg-sky-soft', desc: 'Susun kata jadi ayat' },
  { id: 'tebak_surat', name: 'Tebak Nama Surat', icon: 'question', tint: 'bg-teal-soft', desc: 'Ayat ini dari surat apa?' },
  { id: 'tebak_ayat', name: 'Tebak Nomor Ayat', icon: 'hash', tint: 'bg-rose-soft', desc: 'Ini ayat ke berapa?' },
  { id: 'tebak_juz', name: 'Tebak Juz', icon: 'book2', tint: 'bg-coral-soft', desc: 'Ayat ini di juz berapa?' },
  { id: 'tebak_arti', name: 'Tebak Arti Surat', icon: 'star', tint: 'bg-sun-soft', desc: 'Apa arti nama surat ini?' },
  { id: 'asmaul_husna', name: 'Asmaul Husna', icon: 'moon', tint: 'bg-teal-soft', desc: 'Tebak arti 99 nama Allah' },
] as const;


export type GameType = (typeof GAME_TYPES)[number]['id'];

export type Scope =
  | { kind: 'random' }
  | { kind: 'juz'; juz: number }
  | { kind: 'surah'; surah: number }
  | { kind: 'list'; surahs: number[]; label: string };

export interface Question {
  gameType: GameType;
  text: string;
  surahName: string;
  surahNumber: number;
  ayah: number;
  juz: number;
  options: (string | number)[];
  answer: string | number;
  puzzle?: string[];
  partial?: boolean;
  ask?: string; // pertanyaan khusus (tebak arti)
  latin?: string; // nama latin di bawah teks soal
}

export const QUESTION_COUNT = 10;

interface Cand {
  surah: number;
  name: string;
  ayah: number;
  count: number;
  text: string;
  next?: string;
}

const shuffle = <T,>(a: T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

async function surahPool(scope: Scope, list: Surah[]): Promise<number[]> {
  if (scope.kind === 'surah') return [scope.surah];
  if (scope.kind === 'juz') return surahsInJuz(scope.juz);
  if (scope.kind === 'list') return scope.surahs;
  // acak: pilih beberapa surat, berbobot jumlah ayat
  const total = list.reduce((a, s) => a + s.jumlahAyat, 0);
  const chosen = new Set<number>();
  while (chosen.size < 4) {
    let r = Math.random() * total;
    for (const s of list) {
      r -= s.jumlahAyat;
      if (r <= 0) {
        chosen.add(s.nomor);
        break;
      }
    }
  }
  return [...chosen];
}

/** Tebak Arti Surat: soal dari nama surat, tidak perlu mengunduh isi surat. */
function buildArti(list: Surah[], pool: number[]): Question[] {
  const byNo = new Map(list.map((s) => [s.nomor, s]));
  let nums = shuffle(pool.filter((n) => byNo.has(n)));
  // kurang dari 10 surat (mis. satu surat saja)? tambah surat lain secara acak
  if (nums.length < QUESTION_COUNT) nums = [...nums, ...shuffle(list.map((s) => s.nomor).filter((n) => !nums.includes(n)))];
  const artis = [...new Set(list.map((s) => s.arti))];
  return nums.slice(0, QUESTION_COUNT).map((n, i) => {
    const s = byNo.get(n)!;
    const base = { gameType: 'tebak_arti' as GameType, surahName: s.namaLatin, surahNumber: s.nomor, ayah: 1, juz: juzOf(s.nomor, 1) };
    if (i % 2 === 0) {
      // arah 1: nama surat → artinya
      const wrong = shuffle(artis.filter((a) => a !== s.arti)).slice(0, 3);
      return { ...base, text: s.nama, latin: `${s.nomor}. ${s.namaLatin}`, ask: 'Apa arti nama surat ini?', options: shuffle([s.arti, ...wrong]), answer: s.arti };
    }
    // arah 2: arti → nama surat
    const wrong = shuffle(list.filter((o) => o.arti !== s.arti).map((o) => o.namaLatin)).slice(0, 3);
    return { ...base, text: '', latin: `“${s.arti}”`, ask: 'Surat apa yang namanya berarti…', options: shuffle([s.namaLatin, ...wrong]), answer: s.namaLatin };
  });
}

/** Asmaul Husna: nama → arti, dan arti → nama. Tidak perlu internet. */
async function buildAsmaul(): Promise<Question[]> {
  const names = (await import('../data/asmaul-husna.json')).default as [string, string, string][];
  return shuffle(names.map((n, i) => [n, i] as const))
    .slice(0, QUESTION_COUNT)
    .map(([n, i], k) => {
      const base = { gameType: 'asmaul_husna' as GameType, surahName: '', surahNumber: 0, ayah: i + 1, juz: 0 };
      if (k % 2 === 0) {
        const wrong = shuffle(names.filter((x) => x[2] !== n[2]).map((x) => x[2])).slice(0, 3);
        return { ...base, text: n[0], latin: n[1], ask: 'Apa arti nama Allah ini?', options: shuffle([n[2], ...wrong]), answer: n[2] };
      }
      const wrong = shuffle(names.filter((x) => x[1] !== n[1]).map((x) => x[1])).slice(0, 3);
      return { ...base, text: '', latin: `“${n[2]}”`, ask: 'Nama Allah manakah yang artinya…', options: shuffle([n[1], ...wrong]), answer: n[1] };
    });
}

export async function buildQuestions(type: GameType, scope: Scope): Promise<Question[]> {
  if (type === 'asmaul_husna') return buildAsmaul();
  const list = await fetchSurahList();
  if (type === 'tebak_arti') {
    const pool = scope.kind === 'random' ? list.map((s) => s.nomor) : await surahPool(scope, list);
    return buildArti(list, pool);
  }
  let nums = await surahPool(scope, list);
  if (nums.length > 8) nums = shuffle(nums).slice(0, 8); // batasi unduhan
  const details = await Promise.all(nums.map((n) => fetchSurah(n)));

  let cands: Cand[] = [];
  for (const d of details) {
    const inJuz = scope.kind === 'juz' ? (a: number) => juzOf(d.nomor, a) === scope.juz : () => true;
    d.ayat.forEach((a, i) => {
      if (!inJuz(a.nomorAyat)) return;
      const nx = d.ayat[i + 1];
      cands.push({
        surah: d.nomor,
        name: d.namaLatin,
        ayah: a.nomorAyat,
        count: d.jumlahAyat,
        text: a.teksArab,
        // Bug lama: ayat terakhir surat disambung ke surat berikutnya. Sekarang hanya dalam surat yang sama.
        next: nx && inJuz(nx.nomorAyat) ? nx.teksArab : undefined,
      });
    });
  }
  if (!cands.length) throw new Error('Tidak ada ayat untuk dimainkan.');

  if (type === 'sambung_ayat') cands = cands.filter((c) => c.next);
  if (type === 'puzzle_ayat') {
    const short = cands.filter((c) => {
      const n = arabicWords(c.text).length;
      return n >= 3 && n <= 10;
    });
    if (short.length >= 3) cands = short;
  }
  if (!cands.length) throw new Error('Surat ini terlalu pendek untuk mode ini. Coba mode lain.');

  const picked = shuffle(cands).slice(0, QUESTION_COUNT);
  const allNames = list.map((s) => s.namaLatin);

  return picked.map((c) => {
    const base = { gameType: type, text: c.text, surahName: c.name, surahNumber: c.surah, ayah: c.ayah, juz: juzOf(c.surah, c.ayah) };
    switch (type) {
      case 'tebak_ayat': {
        // Bug lama: pilihan bisa melebihi jumlah ayat surat.
        const lo = Math.max(1, c.ayah - 6), hi = Math.min(c.count, c.ayah + 6);
        const pool = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((n) => n !== c.ayah)).slice(0, 3);
        return { ...base, options: shuffle([c.ayah, ...pool]), answer: c.ayah };
      }
      case 'tebak_juz': {
        const pool = shuffle(Array.from({ length: 30 }, (_, i) => i + 1).filter((n) => n !== base.juz && Math.abs(n - base.juz) <= 4)).slice(0, 3);
        return { ...base, options: shuffle([base.juz, ...pool]), answer: base.juz };
      }
      case 'tebak_surat': {
        const wrong = new Set<string>();
        while (wrong.size < 3) {
          const n = pick(allNames);
          if (n !== c.name) wrong.add(n);
        }
        return { ...base, options: shuffle([c.name, ...wrong]), answer: c.name };
      }
      case 'sambung_ayat': {
        const others = shuffle(cands.filter((o) => o.next && o.next !== c.next && o.text !== c.next).map((o) => o.next!));
        const uniq = [...new Set(others)].slice(0, 3);
        return { ...base, options: shuffle([c.next!, ...uniq]), answer: c.next! };
      }
      case 'lengkapi_ayat': {
        const words = arabicWords(c.text);
        const idxs = words.map((w, i) => ({ w, i })).filter((x) => normalizeArabic(x.w).length >= 3);
        const target = idxs.length ? pick(idxs) : { w: words[0], i: 0 };
        const masked = words.map((w, i) => (i === target.i ? '﴾ ... ﴿' : w)).join(' ');
        const seen = new Set([normalizeArabic(target.w)]);
        const wrong: string[] = [];
        for (const w of shuffle(cands.flatMap((o) => arabicWords(o.text)))) {
          const n = normalizeArabic(w);
          if (n.length >= 3 && !seen.has(n)) {
            seen.add(n);
            wrong.push(w);
          }
          if (wrong.length === 3) break;
        }
        return { ...base, text: masked, options: shuffle([target.w, ...wrong]), answer: target.w };
      }
      case 'puzzle_ayat': {
        let words = arabicWords(c.text);
        let partial = false;
        if (words.length > 10) {
          words = words.slice(0, 8);
          partial = true;
        }
        return { ...base, text: words.join(' '), options: [], answer: words.join(' '), puzzle: shuffle(words), partial };
      }
      default:
        throw new Error('Mode belum tersedia.');
    }
  });
}
