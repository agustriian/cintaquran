import { useState } from 'react';
import Icon from '../components/Icon';
import { Page, PageHeader, Sheet } from '../components/ui';
import { useNow } from '../lib/hooks';
import { CITIES, fmtTime, hijriToday, nextPrayer } from '../lib/prayer';
import { dayKey, setProfile, setState, useStore } from '../lib/store';

export function LocationSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const useGps = () => {
    if (!navigator.geolocation) return setMsg('Perangkat tidak mendukung lokasi.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setProfile({ lat: p.coords.latitude, lng: p.coords.longitude, city: 'Lokasi saya', tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
        setBusy(false);
        onClose();
      },
      () => {
        setBusy(false);
        setMsg('Izin lokasi ditolak. Pilih kota dari daftar.');
      },
      { timeout: 10000 },
    );
  };
  return (
    <Sheet open={open} onClose={onClose} title="Pilih lokasi">
      <button className="btn-teal w-full mb-3" onClick={useGps} disabled={busy}>
        {busy ? 'Mencari lokasi…' : 'Pakai lokasi saya sekarang'}
      </button>
      {msg && <p className="text-xs font-bold text-danger mb-2">{msg}</p>}
      <div className="grid grid-cols-2 gap-2">
        {CITIES.map((c) => (
          <button
            key={c.city}
            className="btn-ghost"
            onClick={() => {
              setProfile({ city: c.city, lat: c.lat, lng: c.lng, tz: c.tz });
              onClose();
            }}
          >
            {c.city}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export default function Sholat() {
  const p = useStore((s) => s.profile);
  const marks = useStore((s) => s.sholat);
  const now = useNow(1000);
  const [loc, setLoc] = useState(false);
  const np = nextPrayer(p.lat, p.lng, now);
  const dk = dayKey(now);
  const diff = Math.max(0, Math.floor((np.time.getTime() - now.getTime()) / 1000));
  const hh = String(Math.floor(diff / 3600)).padStart(2, '0'), mm = String(Math.floor((diff % 3600) / 60)).padStart(2, '0'), ss = String(diff % 60).padStart(2, '0');
  const doneCount = np.today.filter((x) => marks[dk]?.[x.key]).length;

  const toggle = (k: string) => setState((s) => ({ ...s, sholat: { ...s.sholat, [dk]: { ...(s.sholat[dk] || {}), [k]: !s.sholat[dk]?.[k] } } }));

  return (
    <Page>
      <PageHeader title="Jadwal Sholat" kicker={hijriToday(now)} back="/" right={<button className="btn-ghost" onClick={() => setLoc(true)}>{p.city}</button>} />

      <section className="rounded-[28px] bg-teal-deep text-white p-5 text-center">
        <p className="kicker text-[#FFB49E]">Sholat berikutnya · {np.name}</p>
        <p className="font-display text-5xl font-bold mt-2 tracking-wide" aria-live="off">
          {hh}:{mm}:{ss}
        </p>
        <p className="text-sm font-bold text-white/70 mt-1">
          {fmtTime(np.time, p.tz)} · {p.city}
        </p>
      </section>

      <div className="flex items-baseline justify-between mt-6 mb-2.5">
        <h2 className="font-display text-lg font-bold">Hari ini</h2>
        <span className="text-xs font-extrabold text-teal">{doneCount}/5 sudah ditandai</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {np.today.map((x) => {
          const on = !!marks[dk]?.[x.key];
          const past = x.time <= now;
          return (
            <div key={x.key} className={'card rounded-[20px] p-3.5 flex items-center gap-3 ' + (x.key === np.key ? 'ring-2 ring-coral' : '')}>
              <span className="w-11 h-11 rounded-[14px] bg-teal-soft flex items-center justify-center">
                <Icon name={x.key === 'isha' || x.key === 'maghrib' ? 'moon' : 'mosque'} size={28} />
              </span>
              <span className="flex-1">
                <span className="block font-display text-lg font-bold">{x.name}</span>
                <span className="block text-xs font-bold text-muted">{past ? 'Sudah masuk waktu' : 'Belum masuk waktu'}</span>
              </span>
              <span className="font-display text-xl font-bold mr-2">{fmtTime(x.time, p.tz)}</span>
              <button aria-pressed={on} disabled={!past} onClick={() => toggle(x.key)} className={'btn min-w-[88px] ' + (on ? 'bg-teal text-white' : 'bg-coral-soft text-ink')}>
                {on ? 'Sudah' : 'Tandai'}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted mt-4 leading-relaxed">Jadwal dihitung di perangkat (Subuh 20°, Isya 18°, ihtiyat 2 menit). Bisa beda 1–2 menit dari jadwal resmi Kemenag di daerahmu.</p>
      <LocationSheet open={loc} onClose={() => setLoc(false)} />
    </Page>
  );
}
