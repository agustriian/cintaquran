import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import DATA from '../data/dzikir.json';
import { useNow } from '../lib/hooks';
import { fmtTime, prayerTimes, PRAYERS } from '../lib/prayer';
import { dayKey, setState, useStore, type RamadhanDay, type RamadhanYear, type State } from '../lib/store';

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
  // Ramadhan yang sedang berjalan, atau baru selesai (≤ 3 hari Syawal) tetap ditampilkan
  if (h.month === 9) {
    start = addDays(today, -(h.day - 1));
    year = h.year;
  } else if (h.month === 10 && h.day <= 3) {
    for (let i = 1; i < 35; i++) {
      const d = addDays(today, -i);
      const x = hijri(d);
      if (x && x.month === 9 && x.day === 1) {
        start = d;
        year = x.year;
        break;
      }
    }
  }
  if (!start)
    for (let i = 1; i < 400; i++) {
      const d = addDays(today, i);
      const x = hijri(d);
      if (x && x.month === 9 && x.day === 1) {
        start = d;
        year = x.year;
        break;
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
  return { start, len, year, dayNum, active: dayNum >= 1 && dayNum <= len, ended: dayNum > len, daysLeft: dayNum < 1 ? 1 - dayNum : 0, idulFitri: addDays(start, len) };
}

const fmtDate = (d: Date) => d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
const EMPTY: RamadhanYear = { shift: 0, days: {}, juzDone: [] };
const PAGES_TOTAL = 604;
const UDZUR: { k: NonNullable<RamadhanDay['udzur']>; l: string }[] = [
  { k: 'haid', l: 'Haid / nifas' },
  { k: 'sakit', l: 'Sakit' },
  { k: 'safar', l: 'Safar (perjalanan)' },
  { k: 'lainnya', l: 'Lainnya' },
];
type BoolKey = 'sahur' | 'tarawih' | 'witir' | 'tahajud' | 'dhuha' | 'sedekah' | 'kajian' | 'lisan' | 'doaBuka';
const SUNNAH: { k: BoolKey; l: string; icon: string }[] = [
  { k: 'tarawih', l: 'Tarawih', icon: 'mosque' },
  { k: 'witir', l: 'Witir', icon: 'moon' },
  { k: 'tahajud', l: 'Tahajud / qiyamul lail', icon: 'star' },
  { k: 'dhuha', l: 'Dhuha', icon: 'mosque' },
];
const KEBAIKAN: { k: BoolKey; l: string; icon: string }[] = [
  { k: 'sedekah', l: 'Sedekah', icon: 'star' },
  { k: 'kajian', l: 'Kajian / belajar ilmu', icon: 'book2' },
  { k: 'lisan', l: 'Menjaga lisan & emosi', icon: 'check' },
  { k: 'doaBuka', l: 'Berdoa saat berbuka', icon: 'moon' },
];

const DZ = DATA as Record<string, { title: string; arabic: string; latin: string; translation: string; source: string | null }[]>;

/** Skor harian 0..1 dari checklist. */
function scoreOf(d: RamadhanDay | undefined, sholat: Record<string, boolean> | undefined, dz: Record<string, number[]> | undefined) {
  const x = d ?? {};
  const items = [
    !!x.sahur,
    !!x.puasa || !!x.udzur,
    ...PRAYERS.map((p) => !!sholat?.[p.key]),
    !!x.tarawih,
    !!x.witir,
    (x.pages ?? 0) > 0,
    (dz?.pagi?.length ?? 0) >= DZ.pagi.length || (dz?.petang?.length ?? 0) >= DZ.petang.length,
    !!x.sedekah,
    !!x.lisan,
  ];
  return items.filter(Boolean).length / items.length;
}

function Check({ on, label, icon, onClick, disabled }: { on: boolean; label: string; icon: string; onClick: () => void; disabled: boolean }) {
  return (
    <button aria-pressed={on} disabled={disabled} onClick={onClick} className={'min-h-[52px] rounded-2xl px-3 py-2 flex items-center gap-2.5 text-left text-sm font-bold border transition disabled:opacity-50 ' + (on ? 'bg-teal text-white border-teal' : 'bg-bg border-line')}>
      <span className={'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ' + (on ? 'bg-white/20' : 'bg-card')}>
        {on ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12l5 5 9-10" />
          </svg>
        ) : (
          <Icon name={icon} size={22} />
        )}
      </span>
      <span className="leading-tight">{label}</span>
    </button>
  );
}

export default function Ramadhan() {
  const p = useStore((s) => s.profile);
  const all = useStore((s) => s.ramadhan);
  const sholatAll = useStore((s) => s.sholat);
  const dzikirAll = useStore((s) => s.dzikir);
  const now = useNow(1000);
  const dk = dayKey(now);
  const info = useMemo(() => ramadhanInfo(now, (y) => all[y]?.shift ?? 0), [dk, all]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selDay, setSelDay] = useState<number | null>(null);

  if (!info)
    return (
      <Page>
        <PageHeader title="Mode Ramadhan" back="/" />
        <p className="card p-5 text-sm">Browser ini belum mendukung kalender Hijriah.</p>
      </Page>
    );

  const y = all[info.year] ?? EMPTY;
  const upd = (fn: (r: RamadhanYear) => RamadhanYear) => setState((s) => ({ ...s, ramadhan: { ...s.ramadhan, [info.year]: fn(s.ramadhan[info.year] ?? EMPTY) } }));
  const setDay = (n: number, patch: Partial<RamadhanDay>) => upd((r) => ({ ...r, days: { ...r.days, [n]: { ...(r.days[n] || {}), ...patch } } }));

  const days = Array.from({ length: info.len }, (_, i) => {
    const date = addDays(info.start, i);
    const t = prayerTimes(p.lat, p.lng, date);
    const fajr = t.find((x) => x.key === 'fajr')!.time;
    const key = dayKey(date);
    return { n: i + 1, date, key, imsak: new Date(fajr.getTime() - 10 * 60000), subuh: fajr, maghrib: t.find((x) => x.key === 'maghrib')!.time, isToday: key === dk, future: atNoon(date) > atNoon(now) };
  });
  const today = info.active ? days[info.dayNum - 1] : null;
  const cur = days[(selDay ?? (info.active ? info.dayNum : info.ended ? info.len : 1)) - 1];
  const cd = y.days[cur.n] ?? {};
  const locked = cur.future;
  const nextEvent = today ? (now < today.imsak ? { label: 'Imsak', t: today.imsak } : now < today.maghrib ? { label: 'Berbuka', t: today.maghrib } : null) : null;
  const left = nextEvent ? Math.max(0, Math.floor((nextEvent.t.getTime() - now.getTime()) / 1000)) : 0;
  const hms = `${String(Math.floor(left / 3600)).padStart(2, '0')}:${String(Math.floor((left % 3600) / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  const vals = Object.values(y.days);
  const stat = {
    puasa: vals.filter((d) => d.puasa).length,
    tarawih: vals.filter((d) => d.tarawih).length,
    sedekah: vals.filter((d) => d.sedekah).length,
    pages: vals.reduce((a, d) => a + (d.pages ?? 0) + (d.tilawah ?? 0) * 20, 0),
  };
  const qadha = Object.entries(y.days)
    .filter(([, d]) => d.udzur)
    .map(([n, d]) => ({ n: Number(n), ...d }))
    .sort((a, b) => a.n - b.n);
  const qadhaLeft = qadha.filter((q) => !q.qadhaDone).length;
  const khatam = Math.floor(stat.pages / PAGES_TOTAL);
  const pagesInto = stat.pages % PAGES_TOTAL;
  const dailyTarget = Math.ceil(PAGES_TOTAL / info.len);
  const doaBuka = DZ.harian.find((x) => x.title === 'Doa Buka Puasa');
  const zakat = y.zakat ?? { jiwa: 1, nominal: 0, paid: false };
  const sholatDay = sholatAll[cur.key] ?? {};
  const dzDay = dzikirAll[cur.key] ?? {};
  const toggleSholat = (k: string) => setState((s: State) => ({ ...s, sholat: { ...s.sholat, [cur.key]: { ...(s.sholat[cur.key] || {}), [k]: !s.sholat[cur.key]?.[k] } } }));
  const idulLeft = Math.max(0, Math.ceil((atNoon(info.idulFitri).getTime() - atNoon(now).getTime()) / 86400000));
  const lastTen = info.active && info.dayNum >= 20;

  return (
    <Page>
      <PageHeader title={`Ramadhan ${info.year} H`} kicker="Ramadhan tracker" back="/" />

      {/* ---------- Hero ---------- */}
      <section className="relative rounded-[28px] bg-teal-deep text-white p-5 overflow-hidden">
        <svg aria-hidden width="220" height="220" viewBox="0 0 260 260" className="absolute -right-16 -top-12 opacity-10">
          <path d="M130 10a120 120 0 1 0 0 240 95 95 0 1 1 0-240z" fill="#fff" />
        </svg>
        {info.active && today ? (
          <div className="relative">
            <p className="kicker text-[#FFB49E]">
              Hari ke-{today.n} dari {info.len} · {p.city}
            </p>
            {nextEvent ? (
              <>
                <p className="text-sm font-bold text-white/70 mt-2">{nextEvent.label} dalam</p>
                <p className="font-display text-5xl font-bold tracking-wide">{hms}</p>
              </>
            ) : (
              <p className="font-display text-3xl font-bold mt-2">Selamat berbuka puasa</p>
            )}
            <div className="grid grid-cols-3 gap-2 mt-4">
              {(
                [
                  ['Imsak', today.imsak],
                  ['Subuh', today.subuh],
                  ['Buka', today.maghrib],
                ] as const
              ).map(([l, t]) => (
                <div key={l} className="rounded-2xl bg-white/10 p-2.5 text-center">
                  <p className="text-[11px] font-bold text-white/60">{l}</p>
                  <p className="font-display text-xl font-bold">{fmtTime(t, p.tz)}</p>
                </div>
              ))}
            </div>
            <p className="text-xs font-bold text-white/70 mt-3">Idul Fitri ± {idulLeft} hari lagi</p>
          </div>
        ) : info.ended ? (
          <div className="relative">
            <p className="kicker text-[#FFB49E]">Taqabbalallahu minna wa minkum</p>
            <p className="font-display text-3xl font-bold mt-2">Ramadhan telah berlalu</p>
            <p className="text-sm font-semibold text-white/70 mt-1">Lihat rekap ibadahmu dan catat qadha puasa di bawah.</p>
          </div>
        ) : (
          <div className="relative">
            <p className="kicker text-[#FFB49E]">Menuju bulan suci</p>
            <p className="font-display text-5xl font-bold mt-2">{info.daysLeft} hari lagi</p>
            <p className="text-sm font-semibold text-white/70 mt-1">Perkiraan 1 Ramadhan: {info.start.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <p className="text-xs font-semibold text-white/60 mt-2">Tracker harian aktif mulai 1 Ramadhan. Di bawah ini pratinjaunya.</p>
          </div>
        )}
      </section>

      {/* ---------- Pilih hari ---------- */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="font-display text-lg font-bold">Checklist harian</h2>
          <span className="text-xs font-bold text-muted">Ketuk hari untuk melihat/mengisi</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-2 -mx-4 px-4 md:mx-0 md:px-0">
          {days.map((d) => {
            const sc = scoreOf(y.days[d.n], sholatAll[d.key], dzikirAll[d.key]);
            const on = d.n === cur.n;
            return (
              <button key={d.n} onClick={() => setSelDay(d.n)} aria-pressed={on} aria-label={`Hari ke-${d.n}`} className={'shrink-0 w-12 rounded-2xl py-2 flex flex-col items-center gap-1 border ' + (on ? 'bg-coral text-white border-coral' : d.isToday ? 'bg-coral-soft border-coral/40' : 'bg-card border-line') + (d.future && !on ? ' opacity-60' : '')}>
                <span className="text-[10px] font-bold opacity-80">{d.date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
                <span className="font-display text-lg font-bold leading-none">{d.n}</span>
                <span className="w-6 h-1.5 rounded-full bg-black/10 overflow-hidden">
                  <span className={'block h-full ' + (on ? 'bg-white' : 'bg-teal')} style={{ width: `${sc * 100}%` }} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-5 mt-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-xl font-bold">Hari ke-{cur.n}</p>
            <p className="text-xs font-bold text-muted">
              {cur.date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })} · imsak {fmtTime(cur.imsak, p.tz)} · buka {fmtTime(cur.maghrib, p.tz)}
            </p>
          </div>
          <span className="font-display text-2xl font-bold text-teal">{Math.round(scoreOf(cd, sholatDay, dzDay) * 100)}%</span>
        </div>
        {locked && <p className="mt-3 text-xs font-bold text-coral-ink bg-coral-soft rounded-xl px-3 py-2">Hari ini belum tiba. Checklist bisa diisi saat harinya.</p>}

        <h3 className="kicker text-coral mt-5 mb-2">Puasa</h3>
        <div className="grid grid-cols-2 gap-2">
          <Check disabled={locked} on={!!cd.sahur} label="Makan sahur" icon="moon" onClick={() => setDay(cur.n, { sahur: !cd.sahur })} />
          <Check disabled={locked} on={!!cd.puasa} label="Puasa penuh" icon="check" onClick={() => setDay(cur.n, { puasa: !cd.puasa, udzur: undefined })} />
        </div>
        {!cd.puasa && !locked && (
          <div className="mt-2">
            <p className="text-xs font-bold text-muted mb-1.5">Tidak berpuasa karena udzur? (dicatat sebagai utang puasa)</p>
            <div className="flex flex-wrap gap-1.5">
              {UDZUR.map((u) => (
                <button key={u.k} aria-pressed={cd.udzur === u.k} onClick={() => setDay(cur.n, { udzur: cd.udzur === u.k ? undefined : u.k, puasa: false })} className={'chip ' + (cd.udzur === u.k ? 'bg-sun-soft border-sun' : 'bg-card border-line')}>
                  {u.l}
                </button>
              ))}
            </div>
          </div>
        )}

        <h3 className="kicker text-coral mt-5 mb-2">Sholat fardhu</h3>
        <div className="grid grid-cols-5 gap-1.5">
          {PRAYERS.map((x) => {
            const on = !!sholatDay[x.key];
            return (
              <button key={x.key} aria-pressed={on} disabled={locked} onClick={() => toggleSholat(x.key)} className={'min-h-[56px] rounded-2xl text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 border disabled:opacity-50 ' + (on ? 'bg-teal text-white border-teal' : 'bg-bg border-line')}>
                {on ? '✓' : <Icon name="mosque" size={20} />}
                {x.name}
              </button>
            );
          })}
        </div>

        <h3 className="kicker text-coral mt-5 mb-2">Sholat sunnah</h3>
        <div className="grid grid-cols-2 gap-2">
          {SUNNAH.map((x) => (
            <Check key={x.k} disabled={locked} on={!!cd[x.k]} label={x.l} icon={x.icon} onClick={() => setDay(cur.n, { [x.k]: !cd[x.k] })} />
          ))}
        </div>

        <h3 className="kicker text-coral mt-5 mb-2">Al-Qur'an & dzikir</h3>
        <div className="rounded-2xl bg-bg border border-line p-3 flex flex-wrap items-center gap-3">
          <Icon name="quran" size={30} />
          <div className="flex-1 min-w-[140px]">
            <p className="text-sm font-bold">Tilawah hari ini</p>
            <p className="text-xs font-semibold text-muted">Target {dailyTarget} halaman/hari agar khatam</p>
          </div>
          <div className="flex items-center gap-1">
            <button className="w-9 h-9 rounded-xl bg-card border border-line font-bold disabled:opacity-40" disabled={locked} aria-label="Kurangi 1 halaman" onClick={() => setDay(cur.n, { pages: Math.max(0, (cd.pages ?? 0) - 1) })}>
              −
            </button>
            <span className="font-display text-lg font-bold w-12 text-center">{cd.pages ?? 0}</span>
            <button className="w-9 h-9 rounded-xl bg-card border border-line font-bold disabled:opacity-40" disabled={locked} aria-label="Tambah 1 halaman" onClick={() => setDay(cur.n, { pages: (cd.pages ?? 0) + 1 })}>
              +
            </button>
            <button className="h-9 px-2 rounded-xl bg-teal-soft text-xs font-extrabold disabled:opacity-40" disabled={locked} onClick={() => setDay(cur.n, { pages: (cd.pages ?? 0) + 20 })}>
              +1 juz
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2">
          {(['pagi', 'petang'] as const).map((t) => {
            const done = dzDay[t]?.length ?? 0;
            const full = done >= DZ[t].length;
            return (
              <Link key={t} to={`/dzikir?t=${t}`} className={'min-h-[52px] rounded-2xl px-3 py-2 flex items-center gap-2.5 text-sm font-bold border ' + (full ? 'bg-teal text-white border-teal' : 'bg-bg border-line')}>
                <Icon name={t === 'pagi' ? 'star' : 'moon'} size={24} />
                <span className="leading-tight">
                  Dzikir {t}
                  <span className="block text-[11px] font-semibold opacity-80">
                    {done}/{DZ[t].length} · buka
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        <h3 className="kicker text-coral mt-5 mb-2">Kebaikan</h3>
        <div className="grid grid-cols-2 gap-2">
          {KEBAIKAN.map((x) => (
            <Check key={x.k} disabled={locked} on={!!cd[x.k]} label={x.l} icon={x.icon} onClick={() => setDay(cur.n, { [x.k]: !cd[x.k] })} />
          ))}
        </div>
      </section>

      {/* ---------- Rekap ---------- */}
      <section className="card p-5 mt-4">
        <h2 className="font-display text-lg font-bold mb-3">Rekap Ramadhan</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {(
            [
              [`${stat.puasa}/${info.len}`, 'hari puasa', 'bg-teal-soft'],
              [`${stat.tarawih}`, 'malam tarawih', 'bg-sky-soft'],
              [`${stat.pages}`, 'halaman tilawah', 'bg-sun-soft'],
              [`${stat.sedekah}`, 'hari sedekah', 'bg-coral-soft'],
            ] as const
          ).map(([n, l, c]) => (
            <div key={l} className={'rounded-2xl p-3 text-center ' + c}>
              <p className="font-display text-2xl font-bold">{n}</p>
              <p className="text-xs font-extrabold">{l}</p>
            </div>
          ))}
        </div>
        <p className="text-xs font-bold text-muted mt-4 mb-2">Konsistensi {info.len} hari (makin gelap makin lengkap)</p>
        <div className="grid grid-cols-10 gap-1.5">
          {days.map((d) => {
            const sc = scoreOf(y.days[d.n], sholatAll[d.key], dzikirAll[d.key]);
            return (
              <button key={d.n} onClick={() => setSelDay(d.n)} aria-label={`Hari ke-${d.n}: ${Math.round(sc * 100)}%`} className="aspect-square rounded-lg text-[10px] font-bold flex items-center justify-center" style={{ background: sc ? `rgb(15 82 87 / ${0.15 + sc * 0.85})` : 'rgb(var(--line))', color: sc > 0.5 ? '#fff' : undefined }}>
                {d.n}
              </button>
            );
          })}
        </div>
      </section>

      {/* ---------- Khatam ---------- */}
      <section className="card p-5 mt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Target khatam</h2>
          <span className="text-xs font-extrabold text-teal">
            {khatam > 0 ? `Khatam ${khatam}× · ` : ''}
            {pagesInto}/{PAGES_TOTAL} halaman
          </span>
        </div>
        <div className="h-3 rounded-full bg-line mt-3 overflow-hidden">
          <div className="h-full bg-teal rounded-full" style={{ width: `${(pagesInto / PAGES_TOTAL) * 100}%` }} />
        </div>
        <p className="text-xs font-semibold text-muted mt-2">
          Supaya khatam dalam {info.len} hari: ±{dailyTarget} halaman per hari, kira-kira 4 halaman setiap selesai sholat fardhu.
        </p>
        <Link to="/quran" className="btn-teal mt-3">
          <Icon name="quran" size={22} />
          Buka mushaf
        </Link>
      </section>

      {/* ---------- 10 malam terakhir ---------- */}
      <section className={'rounded-[24px] p-5 mt-4 ' + (lastTen ? 'bg-teal-deep text-white' : 'card')}>
        <h2 className="font-display text-lg font-bold">10 malam terakhir · Lailatul Qadar</h2>
        <p className={'text-xs font-semibold mt-1 ' + (lastTen ? 'text-white/70' : 'text-muted')}>Perbanyak ibadah, terutama di malam-malam ganjil. Ketuk malam untuk menandai sudah i'tikaf.</p>
        <div className="grid grid-cols-5 md:grid-cols-10 gap-1.5 mt-3">
          {days.slice(20).map((d) => {
            const dd = y.days[d.n] ?? {};
            const odd = d.n % 2 === 1;
            return (
              <button key={d.n} disabled={d.future} onClick={() => setDay(d.n, { iktikaf: !dd.iktikaf })} aria-pressed={!!dd.iktikaf} aria-label={`Malam ke-${d.n}${odd ? ' (ganjil)' : ''}: i'tikaf`} className={'rounded-xl py-2 text-center border disabled:opacity-50 ' + (dd.iktikaf ? 'bg-coral text-white border-coral' : odd ? 'bg-sun-soft border-sun text-ink' : 'bg-bg border-line text-ink')}>
                <span className="block font-display font-bold">{d.n}</span>
                <span className="block text-[9px] font-bold">{odd ? 'ganjil' : ' '}</span>
              </button>
            );
          })}
        </div>
        <div className={'rounded-2xl p-4 mt-3 ' + (lastTen ? 'bg-white/10' : 'bg-bg')}>
          <p className="text-xs font-extrabold mb-1">Doa yang dianjurkan di malam Lailatul Qadar</p>
          <p lang="ar" dir="rtl" className="font-arabic text-[26px] leading-[2] text-right">
            اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي
          </p>
          <p className="text-[13px] font-bold italic mt-1">Allāhumma innaka ‘afuwwun tuḥibbul ‘afwa fa‘fu ‘annī</p>
          <p className="text-sm font-semibold mt-1">“Ya Allah, sesungguhnya Engkau Maha Pemaaf, menyukai pemaafan, maka maafkanlah aku.”</p>
          <p className={'text-[11px] mt-1 ' + (lastTen ? 'text-white/60' : 'text-muted')}>HR. Tirmidzi no. 3513, Ibnu Majah no. 3850</p>
        </div>
      </section>

      {/* ---------- Utang puasa ---------- */}
      <section className="card p-5 mt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Utang puasa (qadha)</h2>
          <span className={'text-xs font-extrabold ' + (qadhaLeft ? 'text-coral-ink' : 'text-teal')}>{qadhaLeft ? `${qadhaLeft} hari belum diganti` : 'Tidak ada utang'}</span>
        </div>
        {!qadha.length && <p className="text-xs text-muted font-semibold mt-2">Hari yang ditandai tidak puasa karena udzur akan muncul di sini, lalu bisa dicentang setelah diganti.</p>}
        <div className="flex flex-col gap-1.5 mt-3">
          {qadha.map((q) => (
            <div key={q.n} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg px-3 py-2">
              <span className="text-sm font-bold">
                Hari ke-{q.n} · <span className="text-muted font-semibold">{UDZUR.find((u) => u.k === q.udzur)?.l}</span>
              </span>
              <button aria-pressed={!!q.qadhaDone} onClick={() => setDay(q.n, { qadhaDone: !q.qadhaDone })} className={'chip ' + (q.qadhaDone ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
                {q.qadhaDone ? 'Sudah diganti ✓' : 'Tandai sudah diganti'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Zakat fitrah ---------- */}
      <section className="card p-5 mt-4">
        <h2 className="font-display text-lg font-bold">Kalkulator zakat fitrah</h2>
        <p className="text-xs font-semibold text-muted mt-1">2,5 kg beras (atau makanan pokok) per jiwa. Jika dibayar dengan uang, ikuti besaran yang ditetapkan BAZNAS/Kemenag di daerahmu.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-bg p-3">
            <span className="text-sm font-bold">Jumlah jiwa</span>
            <span className="flex items-center gap-1">
              <button className="w-9 h-9 rounded-xl bg-card border border-line font-bold" aria-label="Kurangi jiwa" onClick={() => upd((r) => ({ ...r, zakat: { ...zakat, jiwa: Math.max(1, zakat.jiwa - 1) } }))}>
                −
              </button>
              <span className="font-display text-lg font-bold w-10 text-center">{zakat.jiwa}</span>
              <button className="w-9 h-9 rounded-xl bg-card border border-line font-bold" aria-label="Tambah jiwa" onClick={() => upd((r) => ({ ...r, zakat: { ...zakat, jiwa: zakat.jiwa + 1 } }))}>
                +
              </button>
            </span>
          </div>
          <label className="rounded-2xl bg-bg p-3 text-sm font-bold flex items-center justify-between gap-2">
            Uang per jiwa (Rp)
            <input type="number" inputMode="numeric" min={0} step={1000} value={zakat.nominal || ''} placeholder="contoh 45000" onChange={(e) => upd((r) => ({ ...r, zakat: { ...zakat, nominal: Math.max(0, Number(e.target.value) || 0) } }))} className="w-32 min-h-[40px] px-2 rounded-xl border border-line bg-card text-right font-bold" />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <div className="rounded-2xl bg-teal-soft p-3 text-center">
            <p className="font-display text-2xl font-bold">{(zakat.jiwa * 2.5).toLocaleString('id-ID')} kg</p>
            <p className="text-xs font-extrabold">beras</p>
          </div>
          <div className="rounded-2xl bg-sun-soft p-3 text-center">
            <p className="font-display text-2xl font-bold">{zakat.nominal ? `Rp${(zakat.jiwa * zakat.nominal).toLocaleString('id-ID')}` : '—'}</p>
            <p className="text-xs font-extrabold">jika dengan uang</p>
          </div>
        </div>
        <button aria-pressed={zakat.paid} onClick={() => upd((r) => ({ ...r, zakat: { ...zakat, paid: !zakat.paid } }))} className={'btn w-full mt-3 border ' + (zakat.paid ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
          {zakat.paid ? 'Zakat fitrah sudah ditunaikan ✓' : 'Tandai zakat fitrah sudah ditunaikan'}
        </button>
      </section>

      {/* ---------- Niat & doa ---------- */}
      <section className="card p-5 mt-4">
        <h2 className="font-display text-lg font-bold mb-2">Niat puasa Ramadhan</h2>
        <p lang="ar" dir="rtl" className="font-arabic text-[24px] leading-[2.1] text-right">
          نَوَيْتُ صَوْمَ غَدٍ عَنْ أَدَاءِ فَرْضِ شَهْرِ رَمَضَانَ هٰذِهِ السَّنَةِ لِلّٰهِ تَعَالَى
        </p>
        <p className="text-[13px] font-bold italic text-teal mt-1.5">Nawaitu ṣauma gadin ‘an adā’i farḍi syahri ramaḍāna hāżihis sanati lillāhi ta‘ālā</p>
        <p className="text-sm font-semibold text-ink/80 mt-1">“Aku berniat puasa esok hari untuk menunaikan kewajiban bulan Ramadhan tahun ini karena Allah Ta‘ala.”</p>
        <p className="text-[11px] text-muted mt-2">Lafaz yang umum diajarkan di Indonesia. Niat tempatnya di hati dan dilakukan di malam hari sebelum fajar.</p>
        {doaBuka && (
          <>
            <h2 className="font-display text-lg font-bold mt-5 mb-2">{doaBuka.title}</h2>
            <p lang="ar" dir="rtl" className="font-arabic text-[24px] leading-[2.1] text-right">
              {doaBuka.arabic}
            </p>
            <p className="text-[13px] font-bold italic text-teal mt-1.5">{doaBuka.latin}</p>
            <p className="text-sm font-semibold text-ink/80 mt-1">{doaBuka.translation}</p>
            {doaBuka.source && <p className="text-[11px] text-muted mt-2">{doaBuka.source}</p>}
          </>
        )}
      </section>

      {/* ---------- Imsakiyah ---------- */}
      <section className="card p-5 mt-4">
        <h2 className="font-display text-lg font-bold mb-3">Jadwal imsakiyah · {p.city}</h2>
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
