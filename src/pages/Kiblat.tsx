import { useEffect, useState } from 'react';
import { Page, PageHeader } from '../components/ui';
import { qibla } from '../lib/prayer';
import { useStore } from '../lib/store';
import { LocationSheet } from './Sholat';

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Kiblat() {
  const p = useStore((s) => s.profile);
  const dir = qibla(p.lat, p.lng);
  const [heading, setHeading] = useState<number | null>(null);
  const [need, setNeed] = useState(false);
  const [loc, setLoc] = useState(false);

  useEffect(() => {
    const h = (e: any) => {
      const v = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
      if (v != null) setHeading(v);
    };
    const DOE = (window as any).DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') setNeed(true);
    window.addEventListener('deviceorientationabsolute', h, true);
    window.addEventListener('deviceorientation', h, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', h, true);
      window.removeEventListener('deviceorientation', h, true);
    };
  }, []);

  const ask = async () => {
    try {
      const r = await (window as any).DeviceOrientationEvent.requestPermission();
      if (r === 'granted') setNeed(false);
    } catch {
      /* ditolak */
    }
  };

  const rot = heading == null ? 0 : -heading;
  const aligned = heading != null && Math.abs(((dir - heading + 540) % 360) - 180) < 5;

  return (
    <Page>
      <PageHeader title="Arah Kiblat" kicker={p.city} back="/" right={<button className="btn-ghost" onClick={() => setLoc(true)}>Ganti lokasi</button>} />
      <section className="card p-6 flex flex-col items-center">
        <div className="relative w-[280px] h-[280px] md:w-[320px] md:h-[320px]">
          <div className="absolute inset-0 rounded-full bg-sky-soft border-4 border-card shadow-card transition-transform duration-200" style={{ transform: `rotate(${rot}deg)` }}>
            {['U', 'T', 'S', 'B'].map((d, i) => (
              <span key={d} className="absolute left-1/2 top-1/2 font-display font-bold text-muted" style={{ transform: `rotate(${i * 90}deg) translate(0, -125px) rotate(${-i * 90}deg) translate(-50%, -50%)` }}>
                {d}
              </span>
            ))}
            <div className="absolute left-1/2 top-1/2 w-1.5 h-[120px] -translate-x-1/2 -translate-y-full origin-bottom rounded-full" style={{ transform: `translate(-50%, -100%) rotate(${dir}deg)` }}>
              <div className={'w-full h-full rounded-full ' + (aligned ? 'bg-teal' : 'bg-coral')} />
              <div className={'absolute -top-6 left-1/2 -translate-x-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-extrabold ' + (aligned ? 'bg-teal' : 'bg-coral')}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden>
                  <path d="M4 9l8-5 8 5v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
                </svg>
              </div>
            </div>
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-ink" />
          </div>
        </div>
        <p className="font-display text-3xl font-bold mt-6">{Math.round(dir)}°</p>
        <p className="text-sm font-semibold text-muted text-center">dari arah utara, searah jarum jam</p>
        {heading == null ? (
          <p className="text-xs text-muted text-center mt-3 max-w-xs leading-relaxed">Sensor kompas tidak terdeteksi (biasanya di laptop). Pakai angka derajat di atas dengan kompas, atau buka di HP.</p>
        ) : (
          <p className={'text-sm font-extrabold mt-3 ' + (aligned ? 'text-teal' : 'text-coral-ink')}>{aligned ? 'Sudah menghadap kiblat' : 'Putar HP sampai panah berwarna hijau'}</p>
        )}
        {need && (
          <button className="btn-teal mt-4" onClick={ask}>
            Aktifkan kompas
          </button>
        )}
      </section>
      <p className="text-xs text-muted mt-4 leading-relaxed">Jauhkan HP dari benda logam/magnet. Gerakkan HP membentuk angka 8 kalau arah terasa melenceng.</p>
      <LocationSheet open={loc} onClose={() => setLoc(false)} />
    </Page>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
