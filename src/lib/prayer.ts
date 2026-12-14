import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Qibla } from 'adhan';

// Perhitungan offline. Parameter mendekati Kemenag RI (Subuh 20°, Isya 18°) + ihtiyat 2 menit.
// Hasil bisa beda 1–2 menit dari jadwal resmi Kemenag.

export const PRAYERS = [
  { key: 'fajr', name: 'Subuh' },
  { key: 'dhuhr', name: 'Dzuhur' },
  { key: 'asr', name: 'Ashar' },
  { key: 'maghrib', name: 'Maghrib' },
  { key: 'isha', name: 'Isya' },
] as const;

export type PrayerKey = (typeof PRAYERS)[number]['key'];

export function prayerTimes(lat: number, lng: number, date = new Date()) {
  const params = CalculationMethod.Singapore();
  params.madhab = Madhab.Shafi;
  params.adjustments = { fajr: 2, sunrise: -2, dhuhr: 3, asr: 2, maghrib: 2, isha: 2 };
  const t = new PrayerTimes(new Coordinates(lat, lng), date, params);
  return PRAYERS.map((p) => ({ ...p, time: t[p.key] as Date }));
}

export function nextPrayer(lat: number, lng: number, now = new Date()) {
  const today = prayerTimes(lat, lng, now);
  const nxt = today.find((p) => p.time > now);
  if (nxt) return { ...nxt, today };
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const t2 = prayerTimes(lat, lng, tomorrow);
  return { ...t2[0], today };
}

export function fmtTime(d: Date, tz: string) {
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).replace('.', ':');
}

export function qibla(lat: number, lng: number) {
  return Qibla(new Coordinates(lat, lng));
}

export const CITIES = [
  { city: 'Jakarta', lat: -6.2088, lng: 106.8456, tz: 'Asia/Jakarta' },
  { city: 'Bandung', lat: -6.9175, lng: 107.6191, tz: 'Asia/Jakarta' },
  { city: 'Semarang', lat: -6.9667, lng: 110.4167, tz: 'Asia/Jakarta' },
  { city: 'Yogyakarta', lat: -7.7956, lng: 110.3695, tz: 'Asia/Jakarta' },
  { city: 'Surabaya', lat: -7.2575, lng: 112.7521, tz: 'Asia/Jakarta' },
  { city: 'Sidoarjo', lat: -7.4478, lng: 112.7183, tz: 'Asia/Jakarta' },
  { city: 'Malang', lat: -7.9666, lng: 112.6326, tz: 'Asia/Jakarta' },
  { city: 'Medan', lat: 3.5952, lng: 98.6722, tz: 'Asia/Jakarta' },
  { city: 'Denpasar', lat: -8.6705, lng: 115.2126, tz: 'Asia/Makassar' },
  { city: 'Makassar', lat: -5.1477, lng: 119.4327, tz: 'Asia/Makassar' },
];

export function hijriToday(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('id-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return '';
  }
}
