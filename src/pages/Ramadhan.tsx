import { useMemo } from 'react';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import DATA from '../data/dzikir.json';
import { useNow } from '../lib/hooks';
import { fmtTime, prayerTimes } from '../lib/prayer';
import { dayKey, setState, useStore, type RamadhanDay, type RamadhanYear } from '../lib/store';

// Tanggal Ramadhan dihitung dengan kalender Umm al-Qura di perangkat.
// Awal Ramadhan di Indonesia ditetapkan sidang isbat, jadi bisa digeser ±1 hari.

function hijri(d: Date) {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
    const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '0', 10);
    return { day: get('day'), month: get('month'), year: get('year') };
  } catch {
    return null;
  }
}

const atNoon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export function ramadhanInfo(now = new Date(), shiftOf: (y: number) => number = () => 0) {
  const today = atNoon(now);
  let start: Date | null = null;
  let year = 0;
  const h = hijri(today);
  if (!h) return null;
  if (h.month === 9) {
    start = addDays(today, -(h.day - 1));
    year = h.year;
  } else {
    for (let i = 1; i < 400; i++) {
      const d = addDays(today, i);
      const x = hijri(d);
      if (x && x.month === 9 && x.day === 1) {
        start = d;
        year = x.year;
        break;
      }
    }
  }
  if (!start) return null;
  let len = 30;
  for (let i = 28; i <= 30; i++) {
    const x = hijri(addDays(start, i));
    if (x && x.month !== 9) {
      len = i;
      break;
    }
  }
  start = addDays(start, shiftOf(year));
  const dayNum = Math.floor((today.getTime() - start.getTime()) / 86400000) + 1;
  return { start, len, year, dayNum, active: dayNum >= 1 && dayNum <= len, daysLeft: dayNum < 1 ? 1 - dayNum : 0 };
}

const fmtDate = (d: Date) => d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });

export default function Ramadhan() {
  const p = useStore((s) => s.profile);
  const all = useStore((s) => s.ramadhan);
  const now = useNow(1000);
  const info = useMemo(() => ramadhanInfo(now, (y) => all[y]?.shift ?? 0), [now.getDate(), all]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info)
    return (
      <Page>
        <PageHeader title="Mode Ramadhan" back="/" />
        <p className="card p-5 text-sm">Browser ini belum mendukung kalender Hijriah.</p>
      </Page>
    );

  const y = all[info.year] ?? { shift: 0, days: {}, juzDone: [] };
  const upd = (fn: (r: RamadhanYear) => RamadhanYear) => setState((s) => ({ ...s, ramadhan: { ...s.ramadhan, [info.year]: fn(s.ramadhan[info.year] ?? { shift: 0, days: {}, juzDone: [] }) } }));
  const setDay = (n: number, patch: Partial<RamadhanDay>) => upd((r) => ({ ...r, days: { ...r.days, [n]: { ...(r.days[n] || {}), ...patch } } }));

  const days = Array.from({ length: info.len }, (_, i) => {
    const date = addDays(info.start, i);
    const t = prayerTimes(p.lat, p.lng, date);
    const fajr = t.find((x) => x.key === 'fajr')!.time;
    return { n: i + 1, date, imsak: new Date(fajr.getTime() - 10 * 60000), subuh: fajr, maghrib: t.find((x) => x.key === 'maghrib')!.time, isToday: dayKey(date) === dayKey(now) };
  });
  const today = info.active ? days[info.dayNum - 1] : null;
  const td = today ? y.days[today.n] ?? {} : {};
  const nextEvent = today ? (now < today.imsak ? { label: 'Imsak', t: today.imsak } : now < today.maghrib ? { label: 'Berbuka', t: today.maghrib } : null) : null;
  const left = nextEvent ? Math.max(0, Math.floor((nextEvent.t.getTime() - now.getTime()) / 1000)) : 0;
  const hms = `${String(Math.floor(left / 3600)).padStart(2, '0')}:${String(Math.floor((left % 3600) / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const puasaCount = Object.values(y.days).filter((d) => d.puasa).length;
  const tarawihCount = Object.values(y.days).filter((d) => d.tarawih).length;
  const doaBuka = (DATA as Record<string, { title: string; arabic: string; latin: string; translation: string; source: string | null }[]>).harian.find((x) => x.title === 'Doa Buka Puasa');

  return (
    <Page>
      <PageHeader title={`Ramadhan ${info.year} H`} kicker="Mode Ramadhan" back="/" />

      <section className="relative rounded-[28px] bg-teal-deep text-white p-5 overflow-hidden">
        <svg aria-hidden width="220" height="220" viewBox="0 0 260 260" className="absolute -right-16 -top-12 opacity-10">
          <path d="M130 10a120 120 0 1 0 0 240 95 95 0 1 1 0-240z" fill="#fff" />
        </svg>
        {info.active && today ? (
          <div className="relative">
            <p className="kicker text-[#FFB49E]">Hari ke-{today.n} · {p.city}</p>
            {nextEvent ? (
              <>
                <p className="text-sm font-bold text-white/70 mt-2">{nextEvent.label} dalam</p>
                <p className="font-display text-5xl font-bold tracking-wide">{hms}</p>
              </>
            ) : (
              <p className="font-display text-3xl font-bold mt-2">Selamat berbuka puasa</p>
            )}
            <div className="grid grid-cols-3 gap-2 mt-4">
              {[
                ['Imsak', today.imsak],
                ['Subuh', today.subuh],
                ['Buka', today.maghrib],
              ].map(([l, t]) => (
                <div key={l as string} className="rounded-2xl bg-white/10 p-2.5 text-center">
                  <p className="text-[11px] font-bold text-white/60">{l as string}</p>
                  <p className="font-display text-xl font-bold">{fmtTime(t as Date, p.tz)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative">
            <p className="kicker text-[#FFB49E]">Menuju bulan suci</p>
            <p className="font-display text-5xl font-bold mt-2">{info.daysLeft} hari lagi</p>
            <p className="text-sm font-semibold text-white/70 mt-1">Perkiraan 1 Ramadhan: {info.start.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
        )}
      </section>

      {info.active && today && (
        <section className="card p-5 mt-4">
          <h2 className="font-display text-lg font-bold mb-3">Amalan hari ini</h2>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['puasa', 'Puasa', 'moon'],
                ['tarawih', 'Tarawih', 'mosque'],
                ['sedekah', 'Sedekah', 'star'],
              ] as const
            ).map(([k, l, ic]) => {
              const on = !!td[k];
              return (
                <button key={k} aria-pressed={on} onClick={() => setDay(today.n, { [k]: !on })} className={'rounded-2xl p-3 flex flex-col items-center gap-1.5 border font-bold text-sm ' + (on ? 'bg-teal text-white border-teal' : 'bg-bg border-line')}>
                  <Icon name={ic} size={30} />
                  {l}
                  <span className="text-[11px] opacity-80">{on ? 'Sudah ✓' : 'Belum'}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 mt-4">
            <span className="text-sm font-bold">Tilawah hari ini</span>
            <span className="flex items-center gap-2">
              <button className="btn-ghost w-11 px-0" aria-label="Kurangi" onClick={() => setDay(today.n, { tilawah: Math.max(0, (td.tilawah ?? 0) - 1) })}>
                −
              </button>
              <span className="font-display text-xl font-bold w-16 text-center">{td.tilawah ?? 0} juz</span>
              <button className="btn-ghost w-11 px-0" aria-label="Tambah" onClick={() => setDay(today.n, { tilawah: (td.tilawah ?? 0) + 1 })}>
                +
              </button>
            </span>
          </div>
        </section>
      )}

      <section className="card p-5 mt-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold">Target khatam 30 hari</h2>
          <span className="text-xs font-extrabold text-teal">{y.juzDone.length}/30 juz</span>
        </div>
        <p className="text-xs text-muted font-semibold mt-1 mb-3">Satu juz per hari. Ketuk juz yang sudah selesai dibaca.{today ? ` Hari ini target juz ${Math.min(30, today.n)}.` : ''}</p>
        <div className="grid grid-cols-6 md:grid-cols-10 gap-1.5">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => {
            const on = y.juzDone.includes(j);
            const isTarget = today && j === today.n;
            return (
              <button key={j} aria-pressed={on} aria-label={`Juz ${j}`} onClick={() => upd((r) => ({ ...r, juzDone: on ? r.juzDone.filter((x) => x !== j) : [...r.juzDone, j] }))} className={'aspect-square rounded-xl font-display font-bold text-sm ' + (on ? 'bg-teal text-white' : isTarget ? 'bg-coral-soft ring-2 ring-coral' : 'bg-bg border border-line')}>
                {j}
              </button>
            );
          })}
        </div>
        <p className="text-xs font-bold text-muted mt-3">
          Puasa {puasaCount} hari · Tarawih {tarawihCount} malam
        </p>
      </section>

      {doaBuka && (
        <section className="card p-5 mt-4">
          <h2 className="font-display text-lg font-bold mb-2">{doaBuka.title}</h2>
          <p lang="ar" dir="rtl" className="font-arabic text-[26px] leading-[2.1] text-right">
            {doaBuka.arabic}
          </p>
          <p className="text-[13px] font-bold italic text-teal mt-1.5">{doaBuka.latin}</p>
          <p className="text-sm font-semibold text-ink/80 mt-1">{doaBuka.translation}</p>
          {doaBuka.source && <p className="text-[11px] text-muted mt-2">{doaBuka.source}</p>}
        </section>
      )}

      <section className="card p-5 mt-4">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-display text-lg font-bold">Jadwal imsakiyah · {p.city}</h2>
        </div>
        <div className="overflow-x-auto -mx-2">
          <table className="w-full text-sm min-w-[340px]">
            <thead>
              <tr className="text-xs text-muted text-left">
                <th className="font-bold px-2 py-1.5">Hari</th>
                <th className="font-bold px-2 py-1.5">Tanggal</th>
                <th className="font-bold px-2 py-1.5">Imsak</th>
                <th className="font-bold px-2 py-1.5">Subuh</th>
                <th className="font-bold px-2 py-1.5">Buka</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.n} className={'border-t border-line ' + (d.isToday ? 'bg-coral-soft font-extrabold' : '')}>
                  <td className="px-2 py-2 font-display font-bold">{d.n}</td>
                  <td className="px-2 py-2">{fmtDate(d.date)}</td>
                  <td className="px-2 py-2">{fmtTime(d.imsak, p.tz)}</td>
                  <td className="px-2 py-2">{fmtTime(d.subuh, p.tz)}</td>
                  <td className="px-2 py-2 font-bold">{fmtTime(d.maghrib, p.tz)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <span className="text-xs font-bold text-muted">Sesuaikan dengan hasil sidang isbat:</span>
          {[-1, 0, 1].map((v) => (
            <button key={v} aria-pressed={y.shift === v} onClick={() => upd((r) => ({ ...r, shift: v }))} className={'chip ' + (y.shift === v ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line')}>
              {v === 0 ? 'Sesuai perkiraan' : v < 0 ? 'Mulai 1 hari lebih awal' : 'Mulai 1 hari lebih lambat'}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted mt-3 leading-relaxed">Imsak = 10 menit sebelum Subuh. Tanggal memakai perkiraan kalender Umm al-Qura; ikuti pengumuman resmi Kemenag untuk awal Ramadhan. Waktu bisa beda 1–2 menit dari jadwal resmi daerahmu.</p>
      </section>
    </Page>
  );
}
