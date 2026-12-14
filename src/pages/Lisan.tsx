import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { MicControls, QoriSelect, ReciteWords } from '../components/Recite';
import { BackButton, ErrorBox, Page, PageHeader, Skeleton } from '../components/ui';
import { useSurah, useSurahList } from '../lib/hooks';
import { JUZ30, ayahAudio, toArabicNumber } from '../lib/quran';
import { addXp, getState, setHafal, setProfile, setState, useStore } from '../lib/store';
import { useRecitation } from '../lib/useRecitation';

// Sambung Ayat Lisan: syekh membaca satu ayat, kamu menyambung ayat berikutnya dengan suara, bergantian.

export default function Lisan() {
  const [cfg, setCfg] = useState<{ surah: number; from: number; userFirst: boolean } | null>(null);
  return cfg ? <Play cfg={cfg} onExit={() => setCfg(null)} /> : <Setup onStart={setCfg} />;
}

function Setup({ onStart }: { onStart: (c: { surah: number; from: number; userFirst: boolean }) => void }) {
  const { data, error, retry } = useSurahList();
  const hafalan = useStore((s) => s.hafalan);
  const qori = useStore((s) => s.profile.qori);
  const [surah, setSurah] = useState(() => Number(Object.entries(getState().hafalan).find(([, h]) => h.status !== 'belum')?.[0]) || 114);
  const [from, setFrom] = useState(1);
  const [userFirst, setUserFirst] = useState(false);
  const [all, setAll] = useState(false);
  const info = data?.find((s) => s.nomor === surah);
  const list = data ? (all ? data : data.filter((s) => JUZ30.includes(s.nomor) || hafalan[s.nomor])) : [];

  return (
    <Page>
      <PageHeader title="Sambung Ayat Lisan" kicker="Bergantian dengan syekh" back="/main" />
      <div className="rounded-3xl bg-coral-soft p-4 text-sm font-semibold leading-relaxed mb-4">
        Syekh membaca satu ayat, lalu kamu menyambung ayat berikutnya dengan suaramu. Begitu terus bergantian sampai akhir surat.
      </div>
      {error && <ErrorBox msg={error} onRetry={retry} />}
      {!data && !error && <Skeleton className="h-60" />}
      {data && info && (
        <div className="grid md:grid-cols-[1fr_1.2fr] gap-5">
          <section className="card p-5 flex flex-col gap-4 h-fit">
            <div>
              <p className="kicker text-coral">Surat</p>
              <p className="font-display text-2xl font-bold">{info.namaLatin}</p>
              <p className="text-xs font-bold text-muted">{info.jumlahAyat} ayat</p>
            </div>
            <label className="text-xs font-bold text-muted">
              Mulai dari ayat
              <input type="number" min={1} max={info.jumlahAyat} value={from} onChange={(e) => setFrom(Math.max(1, Math.min(info.jumlahAyat, Number(e.target.value) || 1)))} className="block w-24 min-h-[46px] mt-1 px-3 rounded-xl border border-line bg-bg text-ink text-base font-bold" />
            </label>
            <div>
              <p className="text-xs font-bold text-muted mb-1.5">Siapa duluan?</p>
              <div className="grid grid-cols-2 gap-2">
                <button aria-pressed={!userFirst} onClick={() => setUserFirst(false)} className={'btn border ' + (!userFirst ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
                  Syekh duluan
                </button>
                <button aria-pressed={userFirst} onClick={() => setUserFirst(true)} className={'btn border ' + (userFirst ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
                  Aku duluan
                </button>
              </div>
            </div>
            <QoriSelect value={qori} onChange={(v) => setProfile({ qori: v })} />
            <button className="btn-coral min-h-[52px] text-base" onClick={() => onStart({ surah, from, userFirst })}>
              <Icon name="mic" size={26} />
              Mulai
            </button>
          </section>
          <section>
            <div className="flex gap-2 mb-3">
              <button className={'chip ' + (!all ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line text-muted')} onClick={() => setAll(false)}>
                Juz 30 & hafalanku
              </button>
              <button className={'chip ' + (all ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line text-muted')} onClick={() => setAll(true)}>
                Semua surat
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {list.map((s) => (
                <button key={s.nomor} onClick={() => { setSurah(s.nomor); setFrom(1); }} aria-pressed={s.nomor === surah} className={'text-left p-3 rounded-[18px] border ' + (s.nomor === surah ? 'bg-coral-soft border-coral/50' : 'bg-card border-line')}>
                  <span className="block font-display font-bold truncate">
                    {s.nomor}. {s.namaLatin}
                  </span>
                  <span className="block text-xs font-semibold text-muted">{s.jumlahAyat} ayat</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}

function Play({ cfg, onExit }: { cfg: { surah: number; from: number; userFirst: boolean }; onExit: () => void }) {
  const { data, error, retry } = useSurah(cfg.surah);
  const qori = useStore((s) => s.profile.qori);
  const [i, setI] = useState(cfg.from - 1); // indeks ayat sekarang
  const [ended, setEnded] = useState(false);
  const [score, setScore] = useState({ ok: 0, miss: 0, turns: 0 });
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const userTurn = ((i - (cfg.from - 1)) % 2 === 0) === cfg.userFirst;
  const cur = data?.ayat[i];
  const rec = useRecitation(userTurn && cur ? cur.teksArab : null);
  const saved = useRef(false);
  const startedOnce = useRef(false);

  // setelah mic pernah dinyalakan, giliran berikutnya langsung mendengarkan
  useEffect(() => {
    if (userTurn && startedOnce.current && rec.supported && !ended) {
      const t = setTimeout(() => rec.start(), 350);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, userTurn]);

  const go = () => {
    if (!data) return;
    if (i >= data.ayat.length - 1) setEnded(true);
    else setI(i + 1);
  };

  // giliran syekh: putar otomatis
  useEffect(() => {
    if (!data || !cur || userTurn || ended) return;
    const t = setTimeout(() => {
      if (!audio.current) return;
      audio.current.src = ayahAudio(data.nomor, cur, qori);
      audio.current.play().catch(() => setPlaying(false));
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, data, userTurn, ended]);

  // giliran kita selesai → catat skor lalu lanjut
  useEffect(() => {
    if (!userTurn || !rec.done) return;
    setScore((s) => ({ ok: s.ok + rec.okCount, miss: s.miss + (rec.words.length - rec.okCount), turns: s.turns + 1 }));
    const t = setTimeout(go, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.done]);

  const totalWords = score.ok + score.miss;
  const pct = totalWords ? Math.round((score.ok / totalWords) * 100) : 0;
  const xp = Math.round(score.ok / 2);

  useEffect(() => {
    if (!ended || saved.current || !data) return;
    saved.current = true;
    addXp(xp);
    setState((s) => ({ ...s, bestScore: { ...s.bestScore, lisan: Math.max(s.bestScore.lisan ?? 0, pct) } }));
    if (pct >= 80 && getState().hafalan[data.nomor]) setHafal(data.nomor, { lastReview: new Date().toISOString() });
  }, [ended, data, xp, pct]);

  const replay = () => {
    if (!data || !cur || !audio.current) return;
    audio.current.src = ayahAudio(data.nomor, cur, qori);
    audio.current.play().catch(() => {});
  };

  const preview = useMemo(() => (data ? data.ayat.slice(Math.max(cfg.from - 1, i - 2), i) : []), [data, i, cfg.from]);

  if (ended)
    return (
      <div className="max-w-md mx-auto px-4 pt-10 pb-16 text-center">
        <span className="inline-flex w-24 h-24 rounded-[30px] bg-sun-soft items-center justify-center">
          <Icon name="trophy" size={64} />
        </span>
        <p className="kicker text-coral mt-5">Sambung Ayat Lisan · {data?.namaLatin}</p>
        <h1 className="font-display text-3xl font-bold mt-1">{pct >= 90 ? 'MasyaAllah, lancar!' : pct >= 60 ? 'Bagus, terus latih!' : 'Ayo ulangi lagi'}</h1>
        <div className="grid grid-cols-2 gap-3 mt-6">
          <div className="card p-4">
            <p className="text-xs font-bold text-muted">Ketepatan</p>
            <p className="font-display text-3xl font-bold">{pct}%</p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-bold text-muted">XP didapat</p>
            <p className="font-display text-3xl font-bold text-teal">+{xp}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 mt-6">
          <button className="btn-coral min-h-[50px]" onClick={onExit}>
            Main lagi
          </button>
          <Link className="btn-ghost" to="/main">
            Game lainnya
          </Link>
        </div>
      </div>
    );

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 pb-16">
      <audio ref={audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setTimeout(go, 400); }} preload="none" />
      <header className="flex items-center gap-3 pt-5 pb-3">
        <BackButton to="/main" />
        <div className="flex-1 min-w-0">
          <p className="kicker text-coral">Sambung Ayat Lisan</p>
          <p className="font-display text-lg font-bold truncate">
            {data?.namaLatin ?? '…'} {cur ? `· Ayat ${cur.nomorAyat}` : ''}
          </p>
        </div>
        <button className="btn-ghost" onClick={() => setEnded(true)}>
          Selesai
        </button>
      </header>

      {error && <ErrorBox msg={error} onRetry={retry} />}
      {!data && !error && <Skeleton className="h-64" />}

      {data && cur && (
        <>
          {preview.map((a) => (
            <p key={a.nomorAyat} lang="ar" dir="rtl" className="font-arabic text-xl leading-loose text-right text-muted px-2">
              {a.teksArab} {'\u06DD' + toArabicNumber(a.nomorAyat)}
            </p>
          ))}

          <section className={'rounded-[28px] p-5 mt-3 ' + (userTurn ? 'bg-card border-2 border-coral shadow-card' : 'bg-teal-deep text-white')}>
            <div className="flex items-center justify-between mb-3">
              <span className={'px-3 py-1 rounded-full text-xs font-extrabold ' + (userTurn ? 'bg-coral text-white' : 'bg-white/15')}>{userTurn ? 'Giliranmu' : 'Giliran syekh'}</span>
              <span className={'text-xs font-bold ' + (userTurn ? 'text-muted' : 'text-white/70')}>Ayat {cur.nomorAyat}</span>
            </div>
            {userTurn ? (
              <div className="flex flex-col gap-5">
                <ReciteWords words={rec.words} st={rec.st} ptr={rec.ptr} onWrongTap={replay} />
                {rec.done ? (
                  <p className="text-center font-display text-lg font-bold text-teal">{rec.missCount ? 'Lanjut… (ada yang terlewat)' : 'Benar! Lanjut…'}</p>
                ) : (
                  <MicControls
                    supported={rec.supported}
                    listening={rec.listening}
                    onToggle={() => { if (rec.listening) rec.stop(); else { startedOnce.current = true; rec.start(); } }}
                    onPeek={() => rec.reveal('peek')}
                    onOk={() => rec.reveal('ok')}
                    onWrong={() => rec.reveal('wrong')}
                    hint={rec.err ?? (rec.listening ? (rec.interim ? `Terdengar: ${rec.interim}` : 'Mendengarkan… sambung ayatnya') : rec.supported ? 'Ketuk mic lalu sambung ayatnya' : 'Mode cek manual')}
                  />
                )}
                {!rec.done && (
                  <button className="text-xs font-bold text-muted underline self-center min-h-[32px]" onClick={() => { rec.revealAll(); }}>
                    Lewati (tampilkan ayat)
                  </button>
                )}
              </div>
            ) : (
              <>
                <p lang="ar" dir="rtl" className="font-arabic text-[28px] leading-[2] text-right">
                  {cur.teksArab}
                </p>
                <div className="flex gap-2 mt-3">
                  <button className="btn bg-white/10 border border-white/25 text-white" onClick={replay}>
                    <Icon name={playing ? 'pause' : 'play'} size={22} />
                    {playing ? 'Syekh membaca…' : 'Putar lagi'}
                  </button>
                  <button className="btn bg-white text-teal-deep" onClick={() => { audio.current?.pause(); go(); }}>
                    Lanjut
                  </button>
                </div>
              </>
            )}
          </section>
          <p className="text-xs text-muted text-center mt-4">
            Kata benar: {score.ok} · terlewat/salah: {score.miss}
          </p>
        </>
      )}
    </div>
  );
}
