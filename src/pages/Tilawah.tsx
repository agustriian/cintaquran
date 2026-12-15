import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import { sfx } from '../lib/feedback';
import { shareAchievement } from '../lib/sharecard';
import { dayKey, setProfile, useStore } from '../lib/store';

const TARGETS = [
  { n: 2, l: '2 hlm', sub: '±10 bulan khatam' },
  { n: 4, l: '4 hlm', sub: '±5 bulan' },
  { n: 10, l: '½ juz', sub: '±2 bulan' },
  { n: 20, l: '1 juz', sub: '1 bulan khatam' },
];

/** Pencatat tilawah: halaman mushaf yang dibuka tercatat otomatis. */
export default function Tilawah() {
  const s = useStore((x) => x);
  const target = s.profile.tilawahTarget ?? 4;
  const today = s.tilawah?.[dayKey()]?.length ?? 0;
  const kh = s.khatam ?? { pages: [], count: 0, startedAt: new Date().toISOString() };
  const khPct = Math.round((kh.pages.length / 604) * 100);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { d, n: s.tilawah?.[dayKey(d)]?.length ?? 0 };
  });
  const maxN = Math.max(target, ...days.map((x) => x.n), 1);
  const week = days.reduce((a, x) => a + x.n, 0);
  const left = 604 - kh.pages.length;
  const etaDays = Math.ceil(left / Math.max(1, target));
  const pct = Math.min(100, Math.round((today / target) * 100));
  const lastPage = s.lastRead?.page ?? 1;
  const R = 52, C = 2 * Math.PI * R;

  return (
    <Page>
      <PageHeader title="Tilawah Harian" kicker="Tercatat otomatis dari mushaf" back="/" />
      <div className="grid md:grid-cols-2 gap-4">
        <section className="card p-5 flex items-center gap-5">
          <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden className="shrink-0">
            <circle cx="64" cy="64" r={R} fill="none" stroke="rgb(15 82 87 / 0.12)" strokeWidth="12" />
            <circle cx="64" cy="64" r={R} fill="none" stroke="#FF7A59" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 64 64)" />
            <text x="64" y="62" textAnchor="middle" className="fill-ink" style={{ font: '700 30px Outfit, sans-serif' }}>
              {today}
            </text>
            <text x="64" y="84" textAnchor="middle" className="fill-muted" style={{ font: '700 12px "Plus Jakarta Sans", sans-serif' }}>
              dari {target} hlm
            </text>
          </svg>
          <div className="min-w-0">
            <p className="kicker text-coral">Hari ini</p>
            <p className="font-display text-xl font-bold leading-tight mt-1">{today >= target ? 'MaasyaaAllah, target tercapai!' : `${target - today} halaman lagi`}</p>
            <p className="text-xs font-semibold text-muted mt-1">Halaman dihitung setelah dibuka 20 detik di mushaf.</p>
            <Link to={`/mushaf/${lastPage}`} className="btn-coral mt-3">
              <Icon name="quran" size={22} />
              Lanjut baca hlm {lastPage}
            </Link>
          </div>
        </section>

        <section className="card p-5">
          <p className="text-sm font-extrabold mb-2">Target per hari</p>
          <div className="grid grid-cols-4 gap-2">
            {TARGETS.map((t) => (
              <button key={t.n} aria-pressed={target === t.n} onClick={() => { sfx.tap(); setProfile({ tilawahTarget: t.n }); }} className={'rounded-2xl py-2.5 px-1 border text-center ' + (target === t.n ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
                <span className="block font-display font-bold">{t.l}</span>
                <span className={'block text-[10px] font-bold ' + (target === t.n ? 'text-white/80' : 'text-muted')}>{t.sub}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <div className="flex items-baseline justify-between mb-3">
            <p className="text-sm font-extrabold">7 hari terakhir</p>
            <p className="text-xs font-bold text-muted">{week} halaman</p>
          </div>
          <div className="flex items-end gap-2 h-36" role="img" aria-label={`Grafik tilawah 7 hari: ${days.map((x) => x.n).join(', ')} halaman`}>
            {days.map((x, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[11px] font-extrabold">{x.n || ''}</span>
                <div className={'w-full rounded-t-lg ' + (x.n >= target ? 'bg-teal' : 'bg-coral/70')} style={{ height: `${(x.n / maxN) * 100}%`, minHeight: x.n ? 6 : 2 }} />
                <span className="text-[10px] font-bold text-muted">{x.d.toLocaleDateString('id-ID', { weekday: 'short' })}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] font-semibold text-muted mt-2">Hijau = target tercapai</p>
        </section>

        <section className="card p-5">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-extrabold">Menuju khatam{kh.count ? ` ke-${kh.count + 1}` : ''}</p>
            <p className="font-display text-xl font-bold text-teal">{khPct}%</p>
          </div>
          <div className="h-3 rounded-full bg-line overflow-hidden mt-2">
            <div className="h-full bg-teal rounded-full" style={{ width: `${khPct}%` }} />
          </div>
          <p className="text-xs font-semibold text-muted mt-2">
            {kh.pages.length}/604 halaman · sisa {left} halaman, ±{etaDays} hari lagi dengan target sekarang
          </p>
          {kh.count > 0 && (
            <div className="mt-4 rounded-2xl bg-sun-soft p-3 flex items-center gap-3">
              <Icon name="trophy" size={36} />
              <p className="flex-1 text-sm font-bold">Sudah khatam {kh.count}×. Alhamdulillah!</p>
              <button
                className="btn-teal text-xs"
                onClick={() => shareAchievement({ kicker: 'Alhamdulillah', title: `Khatam Al-Qur’an${kh.count > 1 ? ` ke-${kh.count}` : ''}`, arab: 'خَتْمُ الْقُرْآنِ', sub: 'Semoga Allah menerima tilawah ini dan menjadikan Al-Qur’an penolong di hari kiamat.', name: s.profile.name })}
              >
                Bagikan
              </button>
            </div>
          )}
        </section>
      </div>
    </Page>
  );
}
