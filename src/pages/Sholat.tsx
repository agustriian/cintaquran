import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { Page, PageHeader, Sheet } from '../components/ui';
import { useNow } from '../lib/hooks';
import { chooseCity, loadKabKota, requestDeviceLocation, tzLabel, type KabKota } from '../lib/location';
import { fmtTime, hijriToday, nextPrayer } from '../lib/prayer';
import { dayKey, setState, useStore } from '../lib/store';

export function LocationSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const p = useStore((s) => s.profile);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [all, setAll] = useState<KabKota[]>([]);
  useEffect(() => {
    if (open) loadKabKota().then(setAll);
  }, [open]);
  const norm = (x: string) => x.toLowerCase().replace(/^(kab\.|kota)\s+/, '').replace(/[^a-z0-9]/g, '');
  const list = useMemo(() => {
    const n = norm(q);
    if (!n) return all.filter((c) => POPULAR.includes(c.name));
    return all.filter((c) => norm(c.name).includes(n) || norm(c.prov).startsWith(n)).slice(0, 60);
  }, [q, all]);

  const useGps = async () => {
    setBusy(true);
    setMsg('');
    try {
      await requestDeviceLocation();
      onClose();
    } catch (e) {
      const code = (e as GeolocationPositionError)?.code;
      setMsg(code === 1 ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan browser, atau pilih kota di bawah.' : 'Lokasi belum ketemu. Pastikan GPS menyala, atau pilih kota di bawah.');
    }
    setBusy(false);
  };
  const auto = p.locMode === 'auto';
  return (
    <Sheet open={open} onClose={onClose} title="Lokasi jadwal sholat">
      <div className="rounded-2xl bg-teal-soft p-3 mb-3">
        <p className="text-[11px] font-extrabold text-muted">Lokasi sekarang</p>
        <p className="font-display text-lg font-bold leading-tight">
          {p.city}
          {p.prov ? `, ${p.prov}` : ''}
        </p>
        <p className="text-xs font-bold text-muted">
          {tzLabel(p.tz)} · {auto ? 'otomatis mengikuti lokasi HP' : 'dipilih manual'}
        </p>
      </div>
      <button className="btn-teal w-full mb-1.5" onClick={useGps} disabled={busy}>
        <Icon name="compass" size={22} />
        {busy ? 'Mencari lokasi HP…' : auto ? 'Perbarui dari lokasi HP' : 'Pakai lokasi HP (otomatis)'}
      </button>
      <p className="text-[11px] text-muted mb-3 leading-snug">Mode otomatis: tiap aplikasi dibuka, jadwal menyesuaikan kota tempat HP berada, cocok kalau sering bepergian.</p>
      {msg && <p className="text-xs font-bold text-danger mb-2">{msg}</p>}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kabupaten/kota, mis. Sidoarjo" aria-label="Cari kabupaten atau kota" className="w-full min-h-[46px] px-3 rounded-xl border border-line bg-bg text-sm font-semibold mb-2" />
      <p className="text-[11px] font-extrabold text-muted mb-1.5">{q ? `${list.length} hasil` : 'Kota populer · ketik untuk cari 514 kab/kota se-Indonesia'}</p>
      <div className="flex flex-col gap-1 max-h-[40vh] overflow-y-auto">
        {list.map((c) => (
          <button
            key={c.name + c.prov}
            onClick={() => {
              chooseCity(c);
              onClose();
            }}
            className={'flex items-center justify-between min-h-[48px] px-3 rounded-xl text-left border ' + (p.city === c.name && p.prov === c.prov ? 'bg-teal-soft border-teal' : 'border-transparent hover:bg-bg')}
          >
            <span>
              <span className="block text-sm font-bold">{c.name}</span>
              <span className="block text-[11px] font-semibold text-muted">{c.prov}</span>
            </span>
            <span className="text-[11px] font-extrabold text-muted">{tzLabel(c.tz)}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

const POPULAR = ['Kota Jakarta Pusat', 'Kota Surabaya', 'Kab. Sidoarjo', 'Kota Bandung', 'Kota Semarang', 'Kota Yogyakarta', 'Kota Malang', 'Kota Medan', 'Kota Makassar', 'Kota Denpasar', 'Kota Palembang', 'Kota Balikpapan', 'Kota Banjarmasin', 'Kota Pekanbaru', 'Kota Padang', 'Kota Manado', 'Kota Jayapura'];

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
          {fmtTime(np.time, p.tz)} {tzLabel(p.tz)} · {p.city}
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
