// Umpan balik islami + bunyi ringan (dibuat dengan Web Audio, tanpa file suara).
import { getState } from './store';

export const PUJIAN = [
  'MaasyaaAllah, benar!',
  'Baarakallahu fiik, tepat sekali!',
  'Alhamdulillah, benar!',
  'MaasyaaAllah tabaarakallah!',
  'Allahu Akbar, jawabanmu benar!',
  'Jazaakallahu khairan, hafalanmu kuat!',
];

export const PENYEMANGAT = [
  'Belum tepat, tidak apa-apa. Ayo coba lagi!',
  'Hampir benar! Semangat, insyaAllah berikutnya bisa.',
  'Kurang tepat. Bismillah, pelan-pelan saja.',
  'Belum tepat, tapi tiap usahamu berpahala.',
  'Tetap semangat! Allah menyukai yang terus belajar.',
];

export const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

/** Pesan hasil akhir sesuai nilai (0–100). */
export function hasilPesan(score: number) {
  if (score >= 100) return { title: 'MaasyaaAllah, sempurna!', sub: 'Semua benar. Semoga Allah jaga hafalanmu.' };
  if (score >= 80) return { title: 'Baarakallahu fiik, hebat!', sub: 'Sedikit lagi sempurna, terus murojaah ya.' };
  if (score >= 60) return { title: 'Alhamdulillah, bagus!', sub: 'Ulangi bagian yang salah, insyaAllah makin lancar.' };
  return { title: 'Semangat, jangan menyerah!', sub: 'Yang membaca Al-Qur’an dengan terbata-bata mendapat dua pahala. (HR. Bukhari & Muslim)' };
}

// ---------- bunyi ----------
let ctx: AudioContext | null = null;
const soundOn = () => getState().profile.sound !== false;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.18) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  /** ketukan pilihan */
  tap() {
    if (soundOn()) tone(660, 0, 0.07, 'triangle', 0.08);
  },
  /** jawaban benar: dua nada naik */
  benar() {
    if (!soundOn()) return;
    tone(784, 0, 0.16, 'sine', 0.16);
    tone(1175, 0.11, 0.26, 'sine', 0.16);
  },
  /** jawaban salah: nada rendah lembut */
  salah() {
    if (!soundOn()) return;
    tone(330, 0, 0.18, 'triangle', 0.12);
    tone(262, 0.14, 0.28, 'triangle', 0.12);
  },
  /** selesai: arpeggio */
  selesai() {
    if (!soundOn()) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'sine', 0.14));
  },
};

// ---------- toast ----------
export type ToastKind = 'ok' | 'err' | 'info';
type Listener = (t: { id: number; text: string; sub?: string; kind: ToastKind }) => void;
const listeners = new Set<Listener>();
let seq = 0;
export function onToast(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export function toast(text: string, kind: ToastKind = 'info', sub?: string) {
  const t = { id: ++seq, text, sub, kind };
  listeners.forEach((l) => l(t));
}

/** Pujian + bunyi benar. */
export function feedbackBenar() {
  sfx.benar();
  toast(pick(PUJIAN), 'ok');
}
/** Penyemangat + bunyi salah. */
export function feedbackSalah(sub?: string) {
  sfx.salah();
  toast(pick(PENYEMANGAT), 'err', sub);
}
