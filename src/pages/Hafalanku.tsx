import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBox, Page, PageHeader, Sheet, Skeleton } from '../components/ui';
import { useSurahList } from '../lib/hooks';
import { JUZ30 } from '../lib/quran';
import { daysSince, levelOf, needReview, setHafal, streakOf, useStore, type HafalStatus } from '../lib/store';
import { GAME_TYPES } from '../lib/game';
import { shareProgressCard } from '../lib/sharecard';

const STATUS: { k: HafalStatus; label: string; cls: string; dot: string }[] = [
  { k: 'lancar', label: 'Lancar', cls: 'bg-teal text-white', dot: 'bg-teal' },
  { k: 'hafal', label: 'Hafal', cls: 'bg-teal-soft text-teal', dot: 'bg-[#7CC6B8]' },
  { k: 'sedang', label: 'Sedang dihafal', cls: 'bg-sun-soft text-coral-ink', dot: 'bg-sun' },
  { k: 'belum', label: 'Belum', cls: 'bg-bg text-muted', dot: 'bg-card border border-line' },
];

export default function Hafalanku() {
  const s = useStore((x) => x);
  const { data, error, retry } = useSurahList();
  const [scope, setScope] = useState<'juz30' | 'semua'>('juz30');
  const [sel, setSel] = useState<number | null>(null);
  const lv = levelOf(s.xp);
  const streak = streakOf(s);
  const review = needReview(s);
  const name = (n: number) => data?.find((x) => x.nomor === n)?.namaLatin ?? `Surat ${n}`;
  const count = (n: number) => data?.find((x) => x.nomor === n)?.jumlahAyat ?? 0;
  const statusOf = (n: number): HafalStatus => s.hafalan[n]?.status ?? 'belum';

  const nums = scope === 'juz30' ? JUZ30 : Array.from({ length: 114 }, (_, i) => i + 1);
  const total = nums.length;
  const by = (k: HafalStatus) => nums.filter((n) => statusOf(n) === k).length;
  const lancar = by('lancar'), hafal = by('hafal'), sedang = by('sedang');
  const doneCount = lancar + hafal;
  const sedangList = Object.entries(s.hafalan)
    .filter(([, h]) => h.status === 'sedang')
    .map(([k, h]) => ({ surah: Number(k), ...h }));
  const selInfo = sel ? s.hafalan[sel] : undefined;

  return (
    <Page>
      <PageHeader
        title="Hafalanku"
        kicker="Progres hafalan & murojaah"
        right={
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-coral-soft font-display text-lg font-bold">
            <Icon name="flame" size={22} />
            {streak}
          </span>
        }
      />

      <div className="grid lg:grid-cols-2 gap-4">
        <section className="rounded-[26px] bg-lilac-soft p-4 flex items-center gap-4">
          <span className="w-16 h-16 rounded-[20px] bg-card flex items-center justify-center shrink-0">
            <Icon name="trophy" size={42} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="kicker text-[#3B2F86] dark:text-lilac">Level {lv.level}</p>
            <p className="font-display text-xl font-bold">{lv.title}</p>
            <div className="h-3 rounded-full bg-card mt-2 overflow-hidden">
              <div className="h-full bg-lilac rounded-full" style={{ width: `${(lv.into / lv.need) * 100}%` }} />
            </div>
            <p className="text-xs font-bold mt-1.5 text-muted">
              {lv.into} / {lv.need} XP ke level {lv.level + 1} · total {s.xp} XP
            </p>
          </div>
        </section>

        <section className="card p-4.5 p-[18px]">
          <div className="flex items-center justify-between gap-2">
            <p className="kicker text-teal">Progres {scope === 'juz30' ? 'Juz 30' : 'semua surat'}</p>
            <div className="flex gap-1">
              <button className={'chip ' + (scope === 'juz30' ? 'bg-teal-soft border-teal text-teal' : 'border-line text-muted')} onClick={() => setScope('juz30')}>
                Juz 30
              </button>
              <button className={'chip ' + (scope === 'semua' ? 'bg-teal-soft border-teal text-teal' : 'border-line text-muted')} onClick={() => setScope('semua')}>
                Semua
              </button>
            </div>
          </div>
          <p className="font-display text-[22px] font-bold leading-tight mt-1.5 mb-3">
            {doneCount} dari {total} surat sudah kamu hafal
          </p>
          <div role="img" aria-label={`Lancar ${lancar}, hafal ${hafal}, sedang ${sedang}, belum ${total - doneCount - sedang}`} className="flex h-5 rounded-xl overflow-hidden bg-bg border border-line">
            <span className="bg-teal" style={{ width: `${(lancar / total) * 100}%` }} />
            <span className="bg-[#7CC6B8]" style={{ width: `${(hafal / total) * 100}%` }} />
            <span className="bg-sun" style={{ width: `${(sedang / total) * 100}%` }} />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
            {STATUS.map((x) => (
              <span key={x.k} className="inline-flex items-center gap-1.5 text-xs font-bold">
                <span className={'w-3 h-3 rounded ' + x.dot} />
                {x.label} {x.k === 'belum' ? total - doneCount - sedang : by(x.k)}
              </span>
            ))}
          </div>
          <button className="chip bg-bg border-line mt-3" onClick={() => shareProgressCard({ name: s.profile.name, streak, hafal: Object.values(s.hafalan).filter((h) => h.status === 'hafal' || h.status === 'lancar').length, xp: s.xp, level: `Level ${lv.level} · ${lv.title}` })}>
            Bagikan kartu progres
          </button>
        </section>
      </div>

      {error && <div className="mt-4"><ErrorBox msg={error} onRetry={retry} /></div>}

      <div className="grid lg:grid-cols-2 gap-x-4">
        <section className="mt-6">
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 className="font-display text-lg font-bold">Perlu diulang</h2>
            <span className="text-xs font-extrabold text-danger">{review.length ? `${review.length} surat` : ''}</span>
          </div>
          {!review.length && <p className="card p-4 text-sm text-muted font-semibold">Belum ada. Surat yang sudah hafal akan muncul di sini kalau 7 hari belum diulang atau sering salah.</p>}
          <div className="flex flex-col gap-2.5">
            {review.slice(0, 5).map((r) => (
              <Row key={r.surah} icon="repeat" tint="bg-rose-soft" title={name(r.surah)} sub={r.lastReview ? `Terakhir diulang ${daysSince(r.lastReview)} hari lalu` : 'Belum pernah diulang'} to={`/setor/${r.surah}`} btn="Ulangi" />
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="font-display text-lg font-bold mb-2.5">Sedang dihafal</h2>
          {!sedangList.length && (
            <p className="card p-4 text-sm text-muted font-semibold">
              Belum ada. <Link to="/setor" className="text-teal underline">Mulai setor hafalan</Link> untuk mencatat progres.
            </p>
          )}
          <div className="flex flex-col gap-2.5">
            {sedangList.map((r) => {
              const c = count(r.surah);
              return (
                <Row key={r.surah} icon="mic" tint="bg-teal-soft" title={name(r.surah)} sub={`Ayat ${r.ayahDone} dari ${c || '…'}`} to={`/setor/${r.surah}?from=${r.ayahDone + 1}&to=${Math.min(c || r.ayahDone + 5, r.ayahDone + s.profile.dailyTarget)}`} btn="Lanjut" pct={c ? (r.ayahDone / c) * 100 : 0} />
              );
            })}
          </div>
        </section>
      </div>

      <section className="mt-7">
        <div className="flex items-baseline justify-between mb-2.5">
          <h2 className="font-display text-lg font-bold">Daftar surat</h2>
          <span className="text-xs font-bold text-muted">Ketuk untuk ubah status</span>
        </div>
        {!data && !error && <Skeleton className="h-40" />}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
            {nums.map((n) => {
              const stt = STATUS.find((x) => x.k === statusOf(n))!;
              return (
                <button key={n} onClick={() => setSel(n)} className="card rounded-[18px] p-3 text-left flex flex-col gap-1.5">
                  <span className="font-display font-bold truncate">
                    {n}. {name(n)}
                  </span>
                  <span className={'self-start px-2 py-0.5 rounded-full text-[11px] font-extrabold ' + stt.cls}>{stt.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-7">
        <div className="flex items-baseline justify-between mb-2.5">
          <h2 className="font-display text-lg font-bold">Main sambil murojaah</h2>
          <Link to="/main" className="text-xs font-extrabold text-teal">
            Lihat semua
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {GAME_TYPES.slice(0, 3).map((g) => (
            <Link key={g.id} to={`/main?type=${g.id}`} className={'rounded-[22px] p-3.5 min-h-[100px] flex flex-col justify-between ' + g.tint}>
              <Icon name={g.icon} size={36} />
              <span className="font-display font-bold leading-tight">{g.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <Sheet open={sel !== null} onClose={() => setSel(null)} title={sel ? name(sel) : ''}>
        {sel && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted font-semibold mb-1">
              {selInfo?.ayahDone ? `Sudah disetor sampai ayat ${selInfo.ayahDone}. ` : ''}Pilih status hafalan:
            </p>
            {STATUS.map((x) => (
              <button
                key={x.k}
                onClick={() => {
                  setHafal(sel, { status: x.k, ...(x.k === 'hafal' || x.k === 'lancar' ? { lastReview: selInfo?.lastReview ?? new Date().toISOString(), ayahDone: count(sel) || selInfo?.ayahDone || 0 } : {}) });
                  setSel(null);
                }}
                className={'min-h-[46px] px-4 rounded-2xl border text-left font-bold flex items-center gap-3 ' + (statusOf(sel) === x.k ? 'border-teal bg-teal-soft' : 'border-line')}
              >
                <span className={'w-3.5 h-3.5 rounded ' + x.dot} />
                {x.label}
              </button>
            ))}
            <div className="grid grid-cols-2 gap-2 mt-2">
              <Link to={`/setor/${sel}`} className="btn-coral">
                Setor
              </Link>
              <Link to={`/quran/${sel}`} className="btn-ghost">
                Baca
              </Link>
            </div>
          </div>
        )}
      </Sheet>
    </Page>
  );
}

function Row({ icon, tint, title, sub, to, btn, pct }: { icon: string; tint: string; title: string; sub: string; to: string; btn: string; pct?: number }) {
  return (
    <div className="card rounded-[20px] p-3 flex items-center gap-3">
      <span className={'w-12 h-12 shrink-0 rounded-[15px] flex items-center justify-center ' + tint}>
        <Icon name={icon} size={30} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-display font-bold">{title}</span>
        <span className="block text-xs font-bold text-muted">{sub}</span>
        {pct !== undefined && (
          <span className="block h-2 rounded-full bg-bg mt-1.5 overflow-hidden">
            <span className="block h-full bg-teal" style={{ width: `${Math.max(3, pct)}%` }} />
          </span>
        )}
      </span>
      <Link to={to} className="btn bg-coral-soft text-ink px-3.5 min-h-[40px]">
        {btn}
      </Link>
    </div>
  );
}
