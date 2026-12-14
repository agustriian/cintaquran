import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBox, Page, PageHeader, Skeleton } from '../components/ui';
import { useSurahList } from '../lib/hooks';
import { JUZ30 } from '../lib/quran';
import { useStore } from '../lib/store';
import { speechSupported } from '../lib/speech';

export default function Setor() {
  const { data, error, retry } = useSurahList();
  const hafalan = useStore((s) => s.hafalan);
  const target = useStore((s) => s.profile.dailyTarget);
  const setorTarget = useStore((s) => s.setorTarget);
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'hafal' ? 'hafal' : 'setor';
  const [surah, setSurah] = useState<number>(setorTarget?.surah ?? 78);
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const info = data?.find((s) => s.nomor === surah);
  const done = hafalan[surah]?.ayahDone ?? 0;
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(5);

  useEffect(() => {
    if (!info) return;
    if (setorTarget && setorTarget.surah === surah) {
      setFrom(setorTarget.from);
      setTo(setorTarget.to);
      return;
    }
    const f = done >= info.jumlahAyat ? 1 : done + 1;
    setFrom(f);
    setTo(Math.min(info.jumlahAyat, f + target - 1));
  }, [surah, info, done, target, setorTarget]);

  const list = useMemo(() => {
    if (!data) return [];
    const base = showAll || q ? data : data.filter((s) => JUZ30.includes(s.nomor));
    const k = q.trim().toLowerCase().replace(/[-'\s]/g, '');
    return k ? base.filter((s) => s.namaLatin.toLowerCase().replace(/[-'\s]/g, '').includes(k) || String(s.nomor) === k) : base;
  }, [data, q, showAll]);

  const max = info?.jumlahAyat ?? 1;

  return (
    <Page>
      <PageHeader title={mode === 'hafal' ? 'Hafalkan Ayat Baru' : 'Setor Hafalan'} kicker={mode === 'hafal' ? 'Dengar → Ikuti → Tutup → Sambung' : 'Uji hafalan dengan suara'} />
      <div role="tablist" aria-label="Mode" className="grid grid-cols-2 gap-1.5 p-1.5 mb-4 rounded-2xl bg-card border border-line max-w-md">
        <button role="tab" aria-selected={mode === 'hafal'} onClick={() => setParams({ mode: 'hafal' }, { replace: true })} className={'min-h-[42px] rounded-xl text-sm font-extrabold ' + (mode === 'hafal' ? 'bg-coral-soft' : 'text-muted')}>
          Hafalkan (terpandu)
        </button>
        <button role="tab" aria-selected={mode === 'setor'} onClick={() => setParams({}, { replace: true })} className={'min-h-[42px] rounded-xl text-sm font-extrabold ' + (mode === 'setor' ? 'bg-coral-soft' : 'text-muted')}>
          Setor (uji suara)
        </button>
      </div>

      {!speechSupported() && (
        <div className="rounded-3xl bg-sun-soft p-4 mb-4 text-sm font-semibold leading-relaxed">
          <b>Browser ini belum mendukung pengenalan suara.</b> Buka CintaQuran di Google Chrome (HP Android / laptop) atau Edge. Kamu tetap bisa setor dengan mode cek manual.
        </div>
      )}

      {error && <ErrorBox msg={error} onRetry={retry} />}
      {!data && !error && <Skeleton className="h-64" />}

      {data && info && (
        <div className="grid md:grid-cols-[1fr_1.1fr] gap-5">
          <section className="card p-5 h-fit md:sticky md:top-5">
            <p className="kicker text-coral">{mode === 'hafal' ? 'Yang akan dihafalkan' : 'Yang akan disetor'}</p>
            <div className="flex items-center justify-between gap-3 mt-1">
              <p className="font-display text-2xl font-bold">{info.namaLatin}</p>
              <span lang="ar" dir="rtl" className="font-arabic text-2xl text-teal">
                {info.nama}
              </span>
            </div>
            <p className="text-xs font-bold text-muted">
              {info.jumlahAyat} ayat · sudah disetor sampai ayat {done}
            </p>
            <div className="flex items-end gap-3 mt-4">
              <label className="text-xs font-bold text-muted">
                Dari ayat
                <input type="number" min={1} max={max} value={from} onChange={(e) => setFrom(Math.max(1, Math.min(max, Number(e.target.value) || 1)))} className="block w-24 min-h-[46px] mt-1 px-3 rounded-xl border border-line bg-bg text-ink text-base font-bold" />
              </label>
              <label className="text-xs font-bold text-muted">
                Sampai
                <input type="number" min={1} max={max} value={to} onChange={(e) => setTo(Math.max(1, Math.min(max, Number(e.target.value) || 1)))} className="block w-24 min-h-[46px] mt-1 px-3 rounded-xl border border-line bg-bg text-ink text-base font-bold" />
              </label>
              <button className="btn-ghost text-xs" onClick={() => { setFrom(1); setTo(max); }}>
                Satu surat
              </button>
            </div>
            <button className="btn-coral w-full min-h-[52px] text-base mt-5" onClick={() => nav(`/${mode === 'hafal' ? 'hafal' : 'setor'}/${surah}?from=${Math.min(from, to)}&to=${Math.max(from, to)}`)}>
              <Icon name={mode === 'hafal' ? 'layers' : 'mic'} size={26} />
              {mode === 'hafal' ? 'Mulai menghafal' : 'Mulai setor'}
            </button>
            <p className="text-xs text-muted mt-3 leading-relaxed">
              {mode === 'hafal'
                ? 'Tiap ayat: dengarkan qori, ikuti bacaannya, lalu ayat ditutup dan kamu membaca dari hafalan, kemudian disambung dengan ayat sebelumnya.'
                : 'Ayat akan disembunyikan. Baca dari hafalan, lalu kata yang benar akan muncul satu per satu.'}
            </p>
          </section>

          <section>
            <div className="flex items-center gap-2 min-h-[46px] px-3 rounded-2xl bg-card border border-line mb-3">
              <Icon name="search" size={22} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari surat…" aria-label="Cari surat" className="flex-1 bg-transparent outline-none text-sm font-semibold" />
            </div>
            {!q && (
              <div className="flex gap-2 mb-3">
                <button className={'chip ' + (!showAll ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line text-muted')} onClick={() => setShowAll(false)}>
                  Juz 30
                </button>
                <button className={'chip ' + (showAll ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line text-muted')} onClick={() => setShowAll(true)}>
                  Semua surat
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {list.map((s) => {
                const h = hafalan[s.nomor];
                return (
                  <button key={s.nomor} onClick={() => setSurah(s.nomor)} aria-pressed={s.nomor === surah} className={'text-left p-3 rounded-[18px] border transition ' + (s.nomor === surah ? 'bg-coral-soft border-coral/50' : 'bg-card border-line')}>
                    <span className="block font-display font-bold truncate">{s.namaLatin}</span>
                    <span className="block text-xs font-semibold text-muted">
                      {h?.status === 'hafal' || h?.status === 'lancar' ? 'Sudah hafal' : h?.ayahDone ? `Ayat ${h.ayahDone}/${s.jumlahAyat}` : `${s.jumlahAyat} ayat`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}
