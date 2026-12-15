import { useSyncExternalStore } from 'react';

// Semua progres disimpan di perangkat (localStorage). Tidak ada akun/server di Fase 1.

export type HafalStatus = 'belum' | 'sedang' | 'hafal' | 'lancar';

export interface HafalItem {
  status: HafalStatus;
  ayahDone: number; // ayat terakhir yang berhasil disetor
  lastReview?: string; // ISO
  mistakes: number;
}

export interface State {
  profile: {
    name: string;
    city: string;
    lat: number;
    lng: number;
    tz: string;
    dailyTarget: number;
    qori: string;
    showLatin: boolean;
    showTrans: boolean;
    arabicSize: number;
    dark: boolean;
    readMode: 'mushaf' | 'ayat';
    tikrar?: boolean; // blok warna 4 bagian di mushaf
    setorView?: 'mushaf' | 'ayat'; // tampilan setor hafalan
    prov?: string; // provinsi lokasi sholat
    locMode?: 'auto' | 'manual'; // auto = ikuti GPS HP; belum diisi = belum pernah memilih
    locAt?: number;
  };
  xp: number;
  days: Record<string, { ayat: number; xp: number; udzur?: boolean }>;
  lastRead: { surah: number; ayah: number; name: string; page?: number } | null;
  bookmarks: { surah: number; ayah: number; name: string }[];
  hafalan: Record<number, HafalItem>;
  sholat: Record<string, Record<string, boolean>>;
  bestScore: Record<string, number>;
  setorTarget: { surah: number; from: number; to: number; name: string } | null;
  dzikir: Record<string, Record<string, number[]>>; // tanggal -> jenis -> indeks yang selesai
  tasbihTotal: number;
  ramadhan: Record<string, RamadhanYear>; // tahun hijriah -> data
  installDismissed?: number;
}

export interface RamadhanDay {
  puasa?: boolean;
  udzur?: 'haid' | 'sakit' | 'safar' | 'lainnya';
  qadhaDone?: boolean;
  sahur?: boolean;
  tarawih?: boolean;
  witir?: boolean;
  tahajud?: boolean;
  dhuha?: boolean;
  sedekah?: boolean;
  kajian?: boolean;
  lisan?: boolean;
  doaBuka?: boolean;
  iktikaf?: boolean;
  pages?: number; // halaman tilawah hari itu
  tilawah?: number; // (versi lama: juz)
}
export interface RamadhanYear {
  shift: number; // geser awal Ramadhan (hasil sidang isbat), hari
  days: Record<number, RamadhanDay>;
  juzDone: number[];
  zakat?: { jiwa: number; nominal: number; paid: boolean };
}

const KEY = 'cintaquran_v2';

const DEFAULT: State = {
  profile: {
    name: '',
    city: 'Sidoarjo',
    lat: -7.4478,
    lng: 112.7183,
    tz: 'Asia/Jakarta',
    dailyTarget: 5,
    qori: '05',
    showLatin: true,
    showTrans: true,
    arabicSize: 30,
    dark: false,
    readMode: 'mushaf',
  },
  xp: 0,
  days: {},
  lastRead: null,
  bookmarks: [],
  hafalan: {},
  sholat: {},
  bestScore: {},
  setorTarget: null,
  dzikir: {},
  tasbihTotal: 0,
  ramadhan: {},
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      // Bawa tema dari versi lama kalau ada
      const oldTheme = localStorage.getItem('cintaquran_theme');
      return { ...DEFAULT, profile: { ...DEFAULT.profile, dark: oldTheme === 'true' } };
    }
    const s = JSON.parse(raw);
    return { ...DEFAULT, ...s, profile: { ...DEFAULT.profile, ...(s.profile || {}) } };
  } catch {
    return DEFAULT;
  }
}

let state: State = load();
const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function setState(fn: (s: State) => State) {
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* penyimpanan penuh / diblokir: tetap jalan di memori */
  }
  listeners.forEach((l) => l());
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state),
  );
}

// ---------- Tanggal & streak ----------
export function dayKey(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function streakOf(s: State): number {
  let n = 0;
  const d = new Date();
  const today = s.days[dayKey(d)];
  if (!today || (!today.xp && !today.ayat && !today.udzur)) d.setDate(d.getDate() - 1); // hari ini belum, hitung dari kemarin
  for (;;) {
    const r = s.days[dayKey(d)];
    if (r && (r.xp > 0 || r.ayat > 0 || r.udzur)) {
      if (!r.udzur) n++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  return n;
}

export function addXp(xp: number, ayat = 0) {
  const k = dayKey();
  setState((s) => {
    const cur = s.days[k] || { ayat: 0, xp: 0 };
    return { ...s, xp: s.xp + xp, days: { ...s.days, [k]: { ...cur, xp: cur.xp + xp, ayat: cur.ayat + ayat } } };
  });
}

export const LEVELS = [
  { min: 0, name: 'Hafizh Pemula' },
  { min: 300, name: 'Pejuang Ayat' },
  { min: 900, name: 'Sahabat Quran' },
  { min: 2000, name: 'Penjaga Quran' },
  { min: 4000, name: 'Cahaya Quran' },
];

export function levelOf(xp: number) {
  const level = Math.floor(xp / 150) + 1;
  const into = xp % 150;
  let title = LEVELS[0].name;
  let nextTitle = LEVELS[1].name;
  for (let i = 0; i < LEVELS.length; i++)
    if (xp >= LEVELS[i].min) {
      title = LEVELS[i].name;
      nextTitle = LEVELS[i + 1]?.name ?? LEVELS[i].name;
    }
  return { level, into, need: 150, title, nextTitle };
}

export function setHafal(surah: number, patch: Partial<HafalItem>) {
  setState((s) => {
    const cur: HafalItem = s.hafalan[surah] || { status: 'belum', ayahDone: 0, mistakes: 0 };
    return { ...s, hafalan: { ...s.hafalan, [surah]: { ...cur, ...patch } } };
  });
}

export function setProfile(patch: Partial<State['profile']>) {
  setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
}

export function daysSince(iso?: string) {
  if (!iso) return Infinity;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

/** Surat hafal/lancar yang sudah ≥7 hari tidak diulang, atau sering salah. */
export function needReview(s: State) {
  return Object.entries(s.hafalan)
    .filter(([, h]) => (h.status === 'hafal' || h.status === 'lancar') && (daysSince(h.lastReview) >= 7 || h.mistakes >= 3))
    .map(([k, h]) => ({ surah: Number(k), ...h }))
    .sort((a, b) => daysSince(b.lastReview) - daysSince(a.lastReview));
}

// ---------- Ekspor / impor data ----------
export function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'CintaQuran', version: 2, exportedAt: new Date().toISOString(), data: state }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cintaquran-backup-${dayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importData(file: File): Promise<string> {
  const text = await file.text();
  let j: { app?: string; data?: Partial<State> };
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error('File bukan cadangan CintaQuran yang valid.');
  }
  const d = j?.data;
  if (j?.app !== 'CintaQuran' || !d || typeof d !== 'object' || !d.profile) throw new Error('File bukan cadangan CintaQuran yang valid.');
  setState(() => ({ ...DEFAULT, ...d, profile: { ...DEFAULT.profile, ...d.profile } } as State));
  return `Berhasil dipulihkan: ${d.xp ?? 0} XP, ${Object.keys(d.hafalan ?? {}).length} surat di Hafalanku.`;
}
