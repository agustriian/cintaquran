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
    sound?: boolean; // bunyi umpan balik (default nyala)
    reportWa?: string; // nomor WA guru/orang tua untuk laporan setoran
    tilawahTarget?: number; // target halaman mushaf per hari
  };
  xp: number;
  days: Record<string, { ayat: number; xp: number; udzur?: boolean }>;
  lastRead: { surah: number; ayah: number; name: string; page?: number } | null;
  tilawah?: Record<string, number[]>; // halaman mushaf yang dibaca per hari
  khatam?: { pages: number[]; count: number; startedAt: string; doneAt?: string };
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

// ---------- banyak profil di satu HP (keluarga / murid TPQ) ----------
export interface ProfileMeta {
  id: string;
  name: string;
  color: number;
}
interface ProfilesFile {
  active: string;
  list: ProfileMeta[];
}
const PKEY = 'cintaquran_profiles';
const keyOf = (id: string) => (id === 'p1' ? KEY : `${KEY}_${id}`);
function loadProfiles(): ProfilesFile {
  try {
    const j = JSON.parse(localStorage.getItem(PKEY) || 'null');
    if (j?.list?.length && j.active) return j;
  } catch {
    /* abaikan */
  }
  let name = 'Profil 1';
  try {
    name = JSON.parse(localStorage.getItem(KEY) || '{}')?.profile?.name || name;
  } catch {
    /* abaikan */
  }
  return { active: 'p1', list: [{ id: 'p1', name, color: 0 }] };
}
let profiles: ProfilesFile = typeof localStorage !== 'undefined' ? loadProfiles() : { active: 'p1', list: [{ id: 'p1', name: 'Profil 1', color: 0 }] };
let curKey = keyOf(profiles.active);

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
    const raw = localStorage.getItem(curKey);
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
    localStorage.setItem(curKey, JSON.stringify(state));
  } catch {
    /* penyimpanan penuh / diblokir: tetap jalan di memori */
  }
  listeners.forEach((l) => l());
}

function saveProfiles() {
  try {
    localStorage.setItem(PKEY, JSON.stringify(profiles));
  } catch {
    /* abaikan */
  }
}

export const getProfiles = () => profiles;
export function useProfiles() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => profiles,
  );
}

/** Pengaturan perangkat yang ikut dibawa ke profil baru. */
const DEVICE_KEYS = ['city', 'prov', 'lat', 'lng', 'tz', 'locMode', 'locAt', 'dark', 'qori', 'sound', 'arabicSize', 'readMode', 'setorView'] as const;

export function switchProfile(id: string) {
  if (id === profiles.active || !profiles.list.some((p) => p.id === id)) return;
  profiles = { ...profiles, active: id };
  saveProfiles();
  curKey = keyOf(id);
  state = load();
  listeners.forEach((l) => l());
}

export function addProfile(name: string) {
  const id = 'p' + Date.now().toString(36);
  const dev: Record<string, unknown> = {};
  DEVICE_KEYS.forEach((k) => (dev[k] = state.profile[k]));
  const fresh: State = { ...DEFAULT, profile: { ...DEFAULT.profile, ...dev, name } as State['profile'] };
  try {
    localStorage.setItem(keyOf(id), JSON.stringify(fresh));
  } catch {
    /* abaikan */
  }
  profiles = { ...profiles, list: [...profiles.list, { id, name, color: profiles.list.length % 6 }] };
  saveProfiles();
  switchProfile(id);
}

export function deleteProfile(id: string) {
  if (profiles.list.length <= 1) return;
  try {
    localStorage.removeItem(keyOf(id));
  } catch {
    /* abaikan */
  }
  const list = profiles.list.filter((p) => p.id !== id);
  const active = profiles.active === id ? list[0].id : profiles.active;
  profiles = { active, list };
  saveProfiles();
  curKey = keyOf(active);
  state = load();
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
  if (patch.name !== undefined) {
    profiles = { ...profiles, list: profiles.list.map((p) => (p.id === profiles.active ? { ...p, name: patch.name || 'Tanpa nama' } : p)) };
    saveProfiles();
  }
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

// ---------- tilawah & khatam ----------
/** Catat halaman mushaf yang dibaca hari ini (dipanggil setelah halaman dibuka beberapa detik). */
export function recordPageRead(page: number): 'khatam' | null {
  const k = dayKey();
  let res: 'khatam' | null = null;
  setState((s) => {
    const today = s.tilawah?.[k] ?? [];
    const kh = s.khatam ?? { pages: [], count: 0, startedAt: new Date().toISOString() };
    const already = today.includes(page) && kh.pages.includes(page);
    if (already) return s;
    let khatam = kh.pages.includes(page) ? kh : { ...kh, pages: [...kh.pages, page] };
    if (khatam.pages.length >= 604) {
      res = 'khatam';
      khatam = { pages: [], count: kh.count + 1, startedAt: new Date().toISOString(), doneAt: new Date().toISOString() };
    }
    return { ...s, tilawah: { ...(s.tilawah ?? {}), [k]: today.includes(page) ? today : [...today, page] }, khatam };
  });
  return res;
}
