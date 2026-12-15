// Lokasi untuk jadwal sholat: 514 kabupaten/kota Indonesia (titik pusat + zona waktu) dan GPS HP.
// Data: cahyadsn/wilayah (MIT), lihat src/data/LICENSE-wilayah-cahyadsn.txt.
import { getState, setProfile } from './store';

export interface KabKota {
  name: string; // "Kab. Sidoarjo"
  prov: string; // "Jawa Timur"
  lat: number;
  lng: number;
  tz: string; // IANA
}

const TZ = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];
export const tzLabel = (tz: string) => ({ 'Asia/Jakarta': 'WIB', 'Asia/Pontianak': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' })[tz] ?? tz.split('/').pop()?.replace('_', ' ') ?? tz;

const PROV: Record<string, string> = { 'Daerah Istimewa Yogyakarta': 'DI Yogyakarta', 'Daerah Khusus Ibukota Jakarta': 'DKI Jakarta' };

let list: KabKota[] | null = null;
export async function loadKabKota(): Promise<KabKota[]> {
  if (list) return list;
  const raw = (await import('../data/kabkota.json')).default as [string, string, number, number, number][];
  list = raw.map(([name, prov, lat, lng, tz]) => ({ name: name.replace('Kota Adm. ', 'Kota '), prov: PROV[prov] ?? prov, lat, lng, tz: TZ[tz] }));
  return list;
}

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const x = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

export async function nearest(lat: number, lng: number) {
  const l = await loadKabKota();
  let best = l[0];
  let d = Infinity;
  for (const c of l) {
    const dd = km(lat, lng, c.lat, c.lng);
    if (dd < d) {
      d = dd;
      best = c;
    }
  }
  return { city: best, dist: d };
}

/** Simpan posisi GPS: koordinat asli dipakai untuk hitungan, nama kab/kota terdekat untuk label. */
export async function applyPosition(lat: number, lng: number, mode: 'auto' | 'manual' = 'auto') {
  const { city, dist } = await nearest(lat, lng);
  const inIndo = dist < 150;
  setProfile({
    lat,
    lng,
    city: inIndo ? city.name : 'Lokasi saya',
    prov: inIndo ? city.prov : '',
    tz: inIndo ? city.tz : Intl.DateTimeFormat().resolvedOptions().timeZone,
    locMode: mode,
    locAt: Date.now(),
  });
}

export function getPosition(opts?: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(res, rej, { timeout: 15000, maximumAge: 10 * 60 * 1000, enableHighAccuracy: false, ...opts });
  });
}

/** Minta lokasi HP (memunculkan izin bila belum). */
export async function requestDeviceLocation() {
  const p = await getPosition();
  await applyPosition(p.coords.latitude, p.coords.longitude, 'auto');
}

export function chooseCity(c: KabKota) {
  setProfile({ city: c.name, prov: c.prov, lat: c.lat, lng: c.lng, tz: c.tz, locMode: 'manual', locAt: Date.now() });
}

async function permissionGranted() {
  try {
    const s = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return s?.state === 'granted';
  } catch {
    return false;
  }
}

/**
 * Mode otomatis: tiap aplikasi dibuka, jadwal sholat mengikuti posisi HP (tanpa memunculkan izin lagi).
 * Hanya diperbarui bila pindah lebih dari 5 km, supaya hemat baterai.
 */
export async function syncLocation() {
  const pr = getState().profile;
  if (pr.locMode !== 'auto' || !(await permissionGranted())) return;
  try {
    const p = await getPosition({ maximumAge: 30 * 60 * 1000 });
    if (km(pr.lat, pr.lng, p.coords.latitude, p.coords.longitude) > 5 || !pr.prov) await applyPosition(p.coords.latitude, p.coords.longitude, 'auto');
  } catch {
    /* GPS mati: pakai lokasi terakhir */
  }
}
