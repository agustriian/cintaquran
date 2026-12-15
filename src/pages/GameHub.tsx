import { useState } from 'react';
import { sfx } from '../lib/feedback';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import { Link } from 'react-router-dom';
import { GAME_TYPES, type GameType } from '../lib/game';
import { useSurahList } from '../lib/hooks';
import { useStore } from '../lib/store';

export default function GameHub() {
  const [params] = useSearchParams();
  const [type, setType] = useState<GameType | null>((params.get('type') as GameType) || null);
  const [pick, setPick] = useState<'juz' | 'surah' | null>(null);
  const best = useStore((s) => s.bestScore);
  const hafalan = useStore((s) => s.hafalan);
  const { data } = useSurahList();
  const nav = useNavigate();
  const hafalNums = Object.entries(hafalan)
    .filter(([, h]) => h.status !== 'belum')
    .map(([k]) => Number(k));

  const go = (scope: object) => nav('/main/play', { state: { type, scope } });
  const g = GAME_TYPES.find((x) => x.id === type);

  return (
    <Page>
      <PageHeader title={g ? g.name : 'Main'} kicker={g ? 'Pilih cakupan soal' : 'Uji hafalan sambil main'} back={g ? undefined : false} right={g && <button className="btn-ghost" onClick={() => { setType(null); setPick(null); }}>Ganti game</button>} />

      {!g && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {GAME_TYPES.map((x) => (
              <button key={x.id} onClick={() => { sfx.tap(); if (x.id === 'asmaul_husna') nav('/main/play', { state: { type: x.id, scope: { kind: 'random' } } }); else setType(x.id); }} className={'text-left rounded-[22px] p-4 min-h-[120px] flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 ' + x.tint}>
                <Icon name={x.icon} size={40} />
                <span>
                  <span className="block font-display text-[17px] font-bold leading-tight">{x.name}</span>
                  <span className="block text-xs font-semibold text-muted mt-0.5">{best[x.id] ? `Skor terbaik ${best[x.id]}` : x.desc}</span>
                </span>
              </button>
            ))}
            <Link to="/main/lisan" className="relative text-left rounded-[22px] p-4 min-h-[120px] flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 bg-coral-soft">
              <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-coral text-white text-[10px] font-extrabold">BARU</span>
              <Icon name="mic" size={40} />
              <span>
                <span className="block font-display text-[17px] font-bold leading-tight">Sambung Ayat Lisan</span>
                <span className="block text-xs font-semibold text-muted mt-0.5">{best.lisan ? `Ketepatan terbaik ${best.lisan}%` : 'Bergantian dengan syekh, pakai suaramu'}</span>
              </span>
            </Link>
          </div>
        </>
      )}

      {g && !pick && (
        <div className="grid md:grid-cols-2 gap-3">
          {hafalNums.length > 0 && (
            <button className="card p-4 text-left flex items-center gap-3" onClick={() => go({ kind: 'list', surahs: hafalNums, label: 'Surat hafalanku' })}>
              <Icon name="trophy" size={40} />
              <span>
                <span className="block font-display text-lg font-bold">Dari hafalanku</span>
                <span className="block text-xs font-semibold text-muted">{hafalNums.length} surat yang sedang/sudah dihafal</span>
              </span>
            </button>
          )}
          <button className="card p-4 text-left flex items-center gap-3" onClick={() => go({ kind: 'juz', juz: 30 })}>
            <Icon name="book2" size={40} />
            <span>
              <span className="block font-display text-lg font-bold">Juz 30</span>
              <span className="block text-xs font-semibold text-muted">An-Naba' sampai An-Nas</span>
            </span>
          </button>
          <button className="card p-4 text-left flex items-center gap-3" onClick={() => setPick('juz')}>
            <Icon name="layers" size={40} />
            <span>
              <span className="block font-display text-lg font-bold">Pilih juz</span>
              <span className="block text-xs font-semibold text-muted">Juz 1–30</span>
            </span>
          </button>
          <button className="card p-4 text-left flex items-center gap-3" onClick={() => setPick('surah')}>
            <Icon name="quran" size={40} />
            <span>
              <span className="block font-display text-lg font-bold">Pilih surat</span>
              <span className="block text-xs font-semibold text-muted">Satu surat tertentu</span>
            </span>
          </button>
          <button className="card p-4 text-left flex items-center gap-3" onClick={() => go({ kind: 'random' })}>
            <Icon name="question" size={40} />
            <span>
              <span className="block font-display text-lg font-bold">Acak seluruh Al-Qur'an</span>
              <span className="block text-xs font-semibold text-muted">Untuk yang sudah banyak hafalan</span>
            </span>
          </button>
        </div>
      )}

      {g && pick === 'juz' && (
        <div className="grid grid-cols-5 md:grid-cols-6 gap-2">
          {Array.from({ length: 30 }, (_, i) => (
            <button key={i} onClick={() => go({ kind: 'juz', juz: i + 1 })} className="card rounded-2xl aspect-square flex flex-col items-center justify-center">
              <span className="text-[10px] font-bold text-muted">Juz</span>
              <span className="font-display text-xl font-bold">{i + 1}</span>
            </button>
          ))}
        </div>
      )}

      {g && pick === 'surah' && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {data?.map((s) => (
            <button key={s.nomor} onClick={() => go({ kind: 'surah', surah: s.nomor })} className="card rounded-[18px] p-3 text-left">
              <span className="block font-display font-bold truncate">
                {s.nomor}. {s.namaLatin}
              </span>
              <span className="block text-xs text-muted font-semibold">{s.jumlahAyat} ayat</span>
            </button>
          ))}
        </div>
      )}
    </Page>
  );
}
