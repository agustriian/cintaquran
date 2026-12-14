import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { ErrorBox, Page, PageHeader, Skeleton } from '../components/ui';
import { useSurahList } from '../lib/hooks';
import { JUZ_START } from '../lib/quran';
import { useStore, setState } from '../lib/store';

const TINTS = ['bg-teal-soft', 'bg-coral-soft', 'bg-sky-soft', 'bg-lilac-soft', 'bg-sun-soft', 'bg-rose-soft'];

export function NumBadge({ n, size = 36 }: { n: number; size?: number }) {
  return (
    <span className={'shrink-0 rounded-xl flex items-center justify-center font-display font-bold text-sm ' + TINTS[(n - 1) % TINTS.length]} style={{ width: size, height: size }}>
      {n}
    </span>
  );
}

export function SurahRow({ s, active, to }: { s: { nomor: number; namaLatin: string; nama: string; arti: string; jumlahAyat: number; tempatTurun: string }; active?: boolean; to: string }) {
  return (
    <Link to={to} className={'flex items-center gap-3 p-3 rounded-[18px] border transition ' + (active ? 'bg-coral-soft border-coral/40' : 'bg-card border-line hover:border-teal/40')}>
      <NumBadge n={s.nomor} />
      <span className="flex-1 min-w-0">
        <span className="block font-display text-base font-bold truncate">{s.namaLatin}</span>
        <span className="block text-xs font-semibold text-muted truncate">
          {s.arti} · {s.jumlahAyat} ayat
        </span>
      </span>
      <span lang="ar" dir="rtl" className="font-arabic text-xl text-teal">
        {s.nama}
      </span>
    </Link>
  );
}

export function SurahListPanel({ activeSurah }: { activeSurah?: number }) {
  const { data, error, retry } = useSurahList();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'surat' | 'juz' | 'tanda'>('surat');
  const nav = useNavigate();
  const bookmarks = useStore((s) => s.bookmarks);

  const filtered = useMemo(() => {
    if (!data) return [];
    const k = q.trim().toLowerCase().replace(/[-'\s]/g, '');
    if (!k || /^\d+[:.]\d+$/.test(q.trim())) return data;
    return data.filter((s) => s.namaLatin.toLowerCase().replace(/[-'\s]/g, '').includes(k) || String(s.nomor) === k || s.arti.toLowerCase().includes(q.trim().toLowerCase()));
  }, [data, q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = q.trim().match(/^(\d+)[:.](\d+)$/);
    if (m) nav(`/quran/${m[1]}?ayat=${m[2]}`);
    else if (filtered[0]) nav(`/quran/${filtered[0].nomor}`);
  };

  return (
    <div>
      <form onSubmit={submit}>
        <label htmlFor="cari" className="block font-display text-sm font-bold mb-1.5">
          Cari surat atau ayat
        </label>
        <div className="flex items-center gap-2 min-h-[48px] px-3 rounded-2xl bg-card border border-line focus-within:border-teal">
          <Icon name="search" size={22} />
          <input
            id="cari"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Contoh: Al-Mulk atau 2:255"
            className="flex-1 min-w-0 bg-transparent outline-none text-sm font-semibold placeholder:text-muted"
            inputMode="search"
          />
        </div>
      </form>
      <div role="tablist" aria-label="Urutan" className="grid grid-cols-3 gap-1.5 p-1.5 my-3.5 rounded-2xl bg-card border border-line">
        {(
          [
            ['surat', 'Surat'],
            ['juz', 'Juz'],
            ['tanda', 'Ditandai'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={'min-h-[38px] rounded-xl text-xs font-extrabold transition ' + (tab === k ? 'bg-coral-soft text-ink' : 'text-muted')}>
            {l}
          </button>
        ))}
      </div>

      {error && <ErrorBox msg={error} onRetry={retry} />}
      {!data && !error && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      )}

      {data && tab === 'surat' && (
        <div className="flex flex-col gap-2">
          {filtered.map((s) => (
            <SurahRow key={s.nomor} s={s} active={s.nomor === activeSurah} to={`/quran/${s.nomor}`} />
          ))}
          {!filtered.length && <p className="text-sm text-muted text-center py-6">Surat tidak ditemukan.</p>}
        </div>
      )}

      {data && tab === 'juz' && (
        <div className="grid grid-cols-2 gap-2">
          {JUZ_START.map(([s, a], i) => (
            <Link key={i} to={`/quran/${s}?ayat=${a}`} className="card rounded-[18px] p-3 flex items-center gap-3">
              <NumBadge n={i + 1} />
              <span className="min-w-0">
                <span className="block font-display font-bold">Juz {i + 1}</span>
                <span className="block text-xs font-semibold text-muted truncate">
                  {data.find((x) => x.nomor === s)?.namaLatin} {a}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {data && tab === 'tanda' && (
        <div className="flex flex-col gap-2">
          {!bookmarks.length && <p className="text-sm text-muted text-center py-6">Belum ada ayat yang ditandai. Ketuk ikon pita di samping ayat untuk menandai.</p>}
          {bookmarks.map((b) => (
            <div key={`${b.surah}:${b.ayah}`} className="card rounded-[18px] p-3 flex items-center gap-3">
              <Link to={`/quran/${b.surah}?ayat=${b.ayah}`} className="flex-1 min-w-0 flex items-center gap-3">
                <Icon name="bookmark" size={28} />
                <span className="font-bold">
                  {b.name} · Ayat {b.ayah}
                </span>
              </Link>
              <button
                aria-label="Hapus tanda"
                className="text-xs font-bold text-muted px-2 min-h-[40px]"
                onClick={() => setState((x) => ({ ...x, bookmarks: x.bookmarks.filter((y) => !(y.surah === b.surah && y.ayah === b.ayah)) }))}
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function QuranList() {
  return (
    <Page>
      <PageHeader title="Al-Qur'an" kicker="Baca & dengarkan" />
      <SurahListPanel />
    </Page>
  );
}
