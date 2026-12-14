import { normalizeArabic, similarity } from './quran';

// Pengenalan suara memakai Web Speech API bawaan browser (Chrome/Edge).
// Catatan: Chrome mengirim audio ke server Google untuk dikenali. Fase 2 akan memakai
// model khusus Qur'an (tarteel-ai/whisper-base-ar-quran) yang berjalan di perangkat.

/* eslint-disable @typescript-eslint/no-explicit-any */
export function speechSupported() {
  return typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function createRecognizer(onFinal: (words: string[]) => void, onInterim: (text: string) => void, onState: (s: 'listening' | 'stopped' | 'error', msg?: string) => void) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) return null;
  const rec = new SR();
  rec.lang = 'ar-SA';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let want = false;

  rec.onresult = (e: any) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) onFinal(String(r[0].transcript).split(/\s+/).filter(Boolean));
      else interim += r[0].transcript;
    }
    onInterim(interim);
  };
  rec.onerror = (e: any) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      want = false;
      onState('error', 'Izin mikrofon ditolak. Izinkan mikrofon di pengaturan browser.');
    } else if (e.error === 'network') {
      onState('error', 'Pengenalan suara butuh internet.');
    }
  };
  rec.onend = () => {
    if (want) {
      try {
        rec.start();
      } catch {
        /* sudah jalan */
      }
    } else onState('stopped');
  };

  return {
    start() {
      want = true;
      try {
        rec.start();
      } catch {
        /* sudah jalan */
      }
      onState('listening');
    },
    stop() {
      want = false;
      rec.stop();
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export type WordState = 'hidden' | 'ok' | 'skip' | 'wrong' | 'peek';

export interface Matcher {
  ptr: number;
  miss: number;
  carry: string;
}

const close = (a: string, b: string) => similarity(a, b) >= (b.length <= 3 ? 0.66 : 0.72);

/**
 * Cocokkan kata yang diucapkan dengan kata yang diharapkan.
 * Mengembalikan perubahan status per indeks kata.
 */
export function matchWords(spoken: string[], expected: string[], m: Matcher): { changes: [number, WordState][]; m: Matcher } {
  const changes: [number, WordState][] = [];
  let { ptr, miss, carry } = m;
  for (const raw of spoken) {
    if (ptr >= expected.length) break;
    let w = normalizeArabic(raw).replace(/\s/g, '');
    if (!w) continue;
    if (carry) {
      w = carry + w;
      carry = '';
    }
    let found = -1;
    for (let k = ptr; k < Math.min(expected.length, ptr + 4); k++) {
      if (close(w, expected[k])) {
        found = k;
        break;
      }
      // dua kata digabung oleh pengenal suara
      if (k + 1 < expected.length && close(w, expected[k] + expected[k + 1])) {
        for (let j = ptr; j < k; j++) changes.push([j, 'skip']);
        changes.push([k, 'ok'], [k + 1, 'ok']);
        ptr = k + 2;
        found = -2;
        break;
      }
    }
    if (found === -2) {
      miss = 0;
      continue;
    }
    if (found >= 0) {
      for (let j = ptr; j < found; j++) changes.push([j, 'skip']);
      changes.push([found, 'ok']);
      ptr = found + 1;
      miss = 0;
      continue;
    }
    // potongan kata (kata dipecah)
    if (w.length >= 2 && expected[ptr].startsWith(w)) {
      carry = w;
      continue;
    }
    miss++;
    if (miss >= 2) {
      changes.push([ptr, 'wrong']);
      ptr++;
      miss = 0;
    }
  }
  return { changes, m: { ptr, miss, carry } };
}
