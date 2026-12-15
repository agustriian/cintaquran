// Laporan setoran hafalan dikirim lewat WhatsApp (ke guru, ustadz, atau orang tua).
import { getState } from './store';

const fmtDur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} menit ${s % 60} detik` : `${s} detik`);

/** Normalisasi nomor WA: 0812… → 62812… */
export const waNumber = (n: string) => {
  const d = n.replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('0')) return '62' + d.slice(1);
  if (d.startsWith('8')) return '62' + d;
  return d;
};

export function reportText(r: { surahName: string; surah: number; from: number; to: number; lancar: number; salah: number; intip: number; seconds: number }) {
  const p = getState().profile;
  const date = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return [
    "Assalamu'alaikum. Laporan setoran hafalan:",
    '',
    `👤 Nama: ${p.name || '-'}`,
    `📖 Surat ${r.surahName} (${r.surah}) ayat ${r.from}–${r.to} (${r.to - r.from + 1} ayat)`,
    `✅ Kelancaran: ${r.lancar}%`,
    `❌ Kata salah/terlewat: ${r.salah} · 👀 diintip: ${r.intip}`,
    `⏱️ Durasi: ${fmtDur(r.seconds)}`,
    `📅 ${date}`,
    '',
    `Dicatat dengan aplikasi CintaQuran: ${location.origin}`,
  ].join('\n');
}

export function sendReport(r: Parameters<typeof reportText>[0]) {
  const num = waNumber(getState().profile.reportWa ?? '');
  const url = `https://wa.me/${num}?text=${encodeURIComponent(reportText(r))}`;
  window.open(url, '_blank', 'noopener');
}
