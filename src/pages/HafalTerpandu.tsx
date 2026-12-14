import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { MicControls, QoriSelect, ReciteWords } from '../components/Recite';
import { BackButton, ErrorBox, Skeleton } from '../components/ui';
import { useSurah } from '../lib/hooks';
import { ayahAudio } from '../lib/quran';
import { addXp, getState, setHafal, setProfile, useStore } from '../lib/store';
import { useRecitation } from '../lib/useRecitation';

const STEPS = [
  { k: 'dengar', t: 'Dengar', d: 'Dengarkan qori sambil melihat ayat.' },
  { k: 'ikuti', t: 'Ikuti', d: 'Baca sendiri sambil melihat ayat.' },
  { k: 'tutup', t: 'Tutup', d: 'Ayat ditutup. Baca dari hafalan.' },
  { k: 'sambung', t: 'Sambung', d: 'Baca dari ayat pertama sampai ayat ini tanpa melihat.' },
] as const;

export default function HafalTerpandu() {
  const { surah: sp } = useParams();
  const surah = Number(sp);
  const [params] = useSearchParams();
  const { data, error, retry } = useSurah(surah);
  const qori = useStore((s) => s.profile.qori);
  const target = useStore((s) => s.profile.dailyTarget);
  const done = useStore((s) => s.hafalan[surah]?.ayahDone ?? 0);
  const total = data?.jumlahAyat ?? 0;
  const defFrom = done >= total ? 1 : done + 1;
  const from = Math.max(1, Number(params.get('from')) || defFrom);
  const to = Math.min(total || 999, Number(params.get('to')) || Math.min(total || 999, from + target - 1));

  const ayat = useMemo(() => (data ? data.ayat.filter((a) => a.nomorAyat >= from && a.nomorAyat <= to) : []), [data, from, to]);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [reps, setReps] = useState(3);
  const [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const autoLeft = useRef(0);
  const cur = ayat[idx];

  const rec = useRecitation(step === 2 && cur ? cur.teksArab : null);

  // langkah "Sambung": cek per ayat dengan reveal manual
  const [joinShown, setJoinShown] = useState(false);

  useEffect(() => {
    setCount(0);
    setJoinShown(false);
    audio.current?.pause();
    setPlaying(false);
  }, [idx, step]);

  const play = (times: number) => {
    if (!cur || !audio.current || !data) return;
    autoLeft.current = times;
    audio.current.src = ayahAudio(data.nomor, cur, qori);
    audio.current.play().catch(() => setPlaying(false));
  };

  const onEnded = () => {
    setCount((c) => c + 1);
    autoLeft.current -= 1;
    if (autoLeft.current > 0 && audio.current) {
      setTimeout(() => {
        audio.current!.currentTime = 0;
        audio.current!.play().catch(() => {});
      }, 700);
    } else setPlaying(false);
  };

  // putar otomatis saat masuk langkah Dengar
  useEffect(() => {
    if (step === 0 && cur) {
      const t = setTimeout(() => play(reps), 400);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, idx, cur?.nomorAyat]);

  const next = () => {
    if (step < 2 || (step === 2 && idx > 0)) setStep(step + 1);
    else if (idx < ayat.length - 1) {
      setIdx(idx + 1);
      setStep(0);
    } else finish();
  };

  const finish = () => {
    setFinished(true);
    addXp(ayat.length * 2);
    const h = getState().hafalan[surah];
    if (!h || h.status === 'belum') setHafal(surah, { status: 'sedang', ayahDone: h?.ayahDone ?? 0 });
  };

  const showText = step <= 1;

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 pb-16">
      <audio ref={audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onEnded} preload="none" />
      <header className="flex items-center gap-3 pt-5 pb-3">
        <BackButton to={`/quran/${surah}`} />
        <div className="flex-1 min-w-0">
          <p className="kicker text-coral">Hafalan terpandu</p>
          <h1 className="font-display text-xl md:text-2xl font-bold truncate">
            {data?.namaLatin ?? '…'} · Ayat {from}
            {to > from ? `–${to}` : ''}
          </h1>
        </div>
      </header>

      {error && <ErrorBox msg={error} onRetry={retry} />}
      {!data && !error && <Skeleton className="h-80" />}

      {data && finished && (
        <section className="card p-6 text-center">
          <div className="flex justify-center">
            <Icon name="trophy" size={64} />
          </div>
          <p className="font-display text-2xl font-bold mt-3">Alhamdulillah, {ayat.length} ayat sudah dilatih!</p>
          <p className="text-sm text-muted font-semibold mt-1">Sekarang uji dengan setoran supaya tercatat di Hafalanku. +{ayat.length * 2} XP</p>
          <div className="flex flex-wrap gap-2 justify-center mt-5">
            <Link className="btn-coral" to={`/setor/${surah}?from=${from}&to=${to}`}>
              <Icon name="mic" size={22} />
              Setor sekarang
            </Link>
            <button className="btn-ghost" onClick={() => { setFinished(false); setIdx(0); setStep(0); }}>
              Ulangi latihan
            </button>
          </div>
        </section>
      )}

      {data && cur && !finished && (
        <>
          <div className="flex items-center gap-2 mb-3 text-xs font-bold text-muted">
            <span>
              Ayat {cur.nomorAyat} ({idx + 1}/{ayat.length})
            </span>
            <span className="flex-1 h-2 rounded-full bg-line overflow-hidden">
              <span className="block h-full bg-teal" style={{ width: `${((idx + step / 4) / ayat.length) * 100}%` }} />
            </span>
          </div>

          <ol className="grid grid-cols-4 gap-1.5 mb-4" aria-label="Langkah">
            {STEPS.map((s, i) => {
              const skip = i === 3 && idx === 0;
              return (
                <li key={s.k} className={'rounded-2xl px-2 py-2 text-center text-xs font-extrabold border ' + (i === step ? 'bg-coral text-white border-coral' : i < step ? 'bg-teal-soft border-teal/30 text-teal' : 'bg-card border-line text-muted') + (skip ? ' opacity-40' : '')}>
                  {i + 1}. {s.t}
                </li>
              );
            })}
          </ol>

          <section className="card p-5">
            <p className="text-sm font-bold text-muted mb-3">{STEPS[step].d}</p>

            {showText && (
              <>
                <p lang="ar" dir="rtl" className="font-arabic text-[30px] md:text-[34px] leading-[2.1] text-right">
                  {cur.teksArab}
                </p>
                <p className="text-[13px] font-bold italic text-teal mt-2">{cur.teksLatin}</p>
                <p className="text-sm font-semibold text-ink/80 mt-1">{cur.teksIndonesia}</p>
              </>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-5">
                <ReciteWords words={rec.words} st={rec.st} ptr={rec.ptr} onWrongTap={() => play(1)} />
                {rec.done ? (
                  <p className="text-center font-display text-lg font-bold text-teal">{rec.missCount ? 'Ada kata yang terlewat. Ulangi sekali lagi?' : 'MasyaAllah, sudah hafal ayat ini!'}</p>
                ) : (
                  <MicControls
                    supported={rec.supported}
                    listening={rec.listening}
                    onToggle={() => (rec.listening ? rec.stop() : rec.start())}
                    onPeek={() => rec.reveal('peek')}
                    onOk={() => rec.reveal('ok')}
                    onWrong={() => rec.reveal('wrong')}
                    hint={rec.err ?? (rec.listening ? (rec.interim ? `Terdengar: ${rec.interim}` : 'Mendengarkan…') : rec.supported ? 'Ketuk mic lalu baca ayat ini' : 'Mode cek manual')}
                  />
                )}
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-3">
                {ayat.slice(0, idx + 1).map((a) => (
                  <div key={a.nomorAyat} className="flex items-start gap-3 border-b border-dashed border-line pb-3 last:border-0">
                    <span className="w-8 h-8 shrink-0 rounded-[10px] bg-sun-soft flex items-center justify-center font-display text-sm font-bold">{a.nomorAyat}</span>
                    {joinShown ? (
                      <p lang="ar" dir="rtl" className="flex-1 font-arabic text-2xl leading-[2] text-right">
                        {a.teksArab}
                      </p>
                    ) : (
                      <span className="flex-1 h-4 mt-2 rounded-full bg-line" />
                    )}
                  </div>
                ))}
                {!joinShown && (
                  <button className="btn-ghost self-center" onClick={() => setJoinShown(true)}>
                    Sudah kubaca, tampilkan untuk dicek
                  </button>
                )}
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
            {step === 0 && (
              <>
                <button className="btn-ghost" onClick={() => (playing ? audio.current?.pause() : play(reps))}>
                  <Icon name={playing ? 'pause' : 'play'} size={22} />
                  {playing ? 'Jeda' : `Putar ${reps}×`} · {count}
                </button>
                <button className="chip bg-card border-line" onClick={() => setReps(reps === 3 ? 5 : reps === 5 ? 7 : 3)}>
                  Ulang {reps}× · ganti
                </button>
              </>
            )}
            {step === 1 && (
              <button className="btn-ghost" onClick={() => setCount((c) => c + 1)}>
                Sudah kubaca ({count}/{reps})
              </button>
            )}
            {step >= 2 && (
              <button className="btn-ghost" onClick={() => (step === 2 ? rec.reset() : setJoinShown(false))}>
                Ulangi
              </button>
            )}
            <div className="flex gap-2 ml-auto">
              {step > 0 && (
                <button className="btn-ghost" onClick={() => setStep(0)}>
                  Dengar lagi
                </button>
              )}
              <button className="btn-coral" onClick={next}>
                {step === 3 || (step === 2 && idx === 0) ? (idx < ayat.length - 1 ? 'Ayat berikutnya' : 'Selesai') : 'Lanjut'}
              </button>
            </div>
          </div>
          <div className="mt-4">
            <QoriSelect value={qori} onChange={(v) => setProfile({ qori: v })} />
          </div>
        </>
      )}
    </div>
  );
}
