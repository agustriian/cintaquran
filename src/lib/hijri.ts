// Tanggal Hijriah. Pakai kalender Umm al-Qura bawaan browser kalau benar-benar didukung;
// kalau tidak (sebagian HP Android menampilkan nama bulan Masehi + "SM"), pakai hitungan sendiri.

export const BULAN_HIJRIAH = [
  'Muharram', 'Safar', "Rabi'ul Awal", "Rabi'ul Akhir", 'Jumadil Awal', 'Jumadil Akhir',
  'Rajab', "Sya'ban", 'Ramadhan', 'Syawal', "Dzulqa'dah", 'Dzulhijjah',
];

export type Hijri = { day: number; month: number; year: number };

function viaIntl(d: Date): Hijri | null {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
    if (!f.resolvedOptions().calendar.startsWith('islamic')) return null;
    const parts = f.formatToParts(d);
    const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '', 10);
    const h = { day: get('day'), month: get('month'), year: get('year') };
    if (!(h.day >= 1 && h.day <= 30 && h.month >= 1 && h.month <= 12 && h.year > 1300 && h.year < 1700)) return null;
    return h;
  } catch {
    return null;
  }
}

// Kalender Hijriah tabular (aritmetika), selisih paling banyak ±1 hari dari Umm al-Qura.
function viaArithmetic(d: Date): Hijri {
  const jd = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) + 2440588;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

export function toHijri(d: Date): Hijri {
  return viaIntl(d) ?? viaArithmetic(d);
}

export function formatHijri(d: Date): string {
  const h = toHijri(d);
  return `${h.day} ${BULAN_HIJRIAH[h.month - 1]} ${h.year} H`;
}
