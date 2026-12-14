import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { BackButton, ErrorBox, Skeleton } from '../components/ui';
import { useNow, useSurah } from '../lib/hooks';
import { arabicWords, ayahAudio, normalizeArabic } from '../lib/quran';
import { createRecognizer, matchWords, speechSupported, type Matcher, type WordState } from '../lib/speech';
import { addXp, getState, setHafal, setState, useStore } from '../lib/store';

type Mode = 'hidden' | 'awal' | 'samar';

interface W {
  text: string;
  norm: string;
  ayah: number;
  first: boolean;
}

export default function SetorRun() {
  const { surah: sp } = useParams();
  const surah = Number(sp);
  const [params] = useSearchParams();
  const { data, error, retry } = useSurah(surah);
  const qori = useStore((s) => s.profile.qori);
  const from = Math.max(1, Number(params.get('from')) || 1);
  const to = Math.min(data?.jumlahAyat ?? 999, Number(params.get('to')) || data?.jumlahAyat || 999);

  const words: W[] = useMemo(() => {
    if (!data) return [];
    const out: W[] = [];
    data.ayat
      .filter((a) => a.nomorAyat >= from && a.nomorAyat <= to)
      .forEach((a) => arabicWords(a.teksArab).forEach((t, i) => out.push({ text: t, norm: normalizeArabic(t).replace(/\s/g, ''), ayah: a.nomorAyat, first: i === 0 })));
    return out;
  }, [data, from, to]);

  const [st, setSt] = useState<WordState[]>([]);
  const matcher = useRef<Matcher>({ ptr: 0, miss: 0, carry: '' });
  const [ptr, setPtr] = useState(0);
  const [mode, setMode] = useState<Mode>('hidden');
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [startAt] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  const recRef = useRef<ReturnType<typeof createRecognizer>>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const now = useNow(1000);
  const supported = speechSupported();

  useEffect(() => {
    setSt(words.map(() => 'hidden'));
    matcher.current = { ptr: 0, miss: 0, carry: '' };
    setPtr(0);
    setFinished(false);
    saved.current = false;
  }, [words]);

  const apply = (changes: [number, WordState][], newPtr: number) => {
    setSt((prev) => {
      const n = [...prev];
      changes.forEach(([i, s]) => (n[i] = s));
      return n;
    });
    setPtr(newPtr);
  };

  useEffect(() => {
    if (!words.length) return;
    const expected = words.map((w) => w.norm);
    const rec = createRecognizer(
      (spoken) => {
        const r = matchWords(spoken, expected, matcher.current);
        matcher.current = r.m;
        apply(r.changes, r.m.ptr);
      },
      setInterim,
      (s, msg) => {
        setListening(s === 'listening');
        if (msg) setErr(msg);
      },
    );
    recRef.current = rec;
    return () => rec?.stop();
  }, [words]);

  useEffect(() => {
    if (words.length && ptr >= words.length && !finished) {
      recRef.current?.stop();
      setFinished(true);
    }
  }, [ptr, words.length, finished]);

  // simpan hasil sekali saat selesai
  const saved = useRef(false);
  const ok = st.filter((s) => s === 'ok').length;
  const skip = st.filter((s) => s === 'skip').length;
  const wrong = st.filter((s) => s === 'wrong').length;
  const peek = st.filter((s) => s === 'peek').length;
  const ayatCount = to - from + 1;
  useEffect(() => {
    if (!finished || saved.current || !data) return;
    saved.current = true;
    const mistakes = skip + wrong;
    const xp = ayatCount * 5 + (mistakes === 0 ? 10 : 0);
    addXp(xp, ayatCount);
    const prev = getState().hafalan[surah];
    const reachedEnd = Math.max(prev?.ayahDone ?? 0, to) >= data.jumlahAyat;
    const status = reachedEnd ? (prev?.status === 'hafal' && mistakes === 0 ? 'lancar' : prev?.status === 'lancar' ? 'lancar' : 'hafal') : 'sedang';
    setHafal(surah, { status, ayahDone: Math.max(prev?.ayahDone ?? 0, to), lastReview: new Date().toISOString(), mistakes: mistakes + peek });
    const nextFrom = to >= data.jumlahAyat ? null : to + 1;
    setState((s) => ({
      ...s,
      setorTarget: nextFrom ? { surah, from: nextFrom, to: Math.min(data.jumlahAyat, nextFrom + s.profile.dailyTarget - 1), name: data.namaLatin } : null,
    }));
  }, [finished, data, surah, to, ayatCount, skip, wrong, peek]);

  const reveal = (state: WordState) => {
    const i = matcher.current.ptr;
    if (i >= words.length) return;
    matcher.current = { ptr: i + 1, miss: 0, carry: '' };
    apply([[i, state]], i + 1);
  };

  const restartAyah = () => {
    const curAyah = words[Math.min(ptr, words.length - 1)]?.ayah;
    const start = words.findIndex((w) => w.ayah === curAyah);
    setSt((prev) => prev.map((s, i) => (i >= start ? 'hidden' : s)));
    matcher.current = { ptr: start, miss: 0, carry: '' };
    setPtr(start);
  };

  const playAyah = (n: number) => {
    const a = data?.ayat.find((x) => x.nomorAyat === n);
    if (a && audio.current) {
      audio.current.src = ayahAudio(surah, a, qori);
      audio.current.play().catch(() => {});
    }
  };

  const elapsed = Math.floor((now.getTime() - startAt) / 1000);
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const ayahs = [...new Set(words.map((w) => w.ayah))];
  const curAyah = words[Math.min(ptr, words.length - 1)]?.ayah;

  const wordView = (w: W, i: number) => {
    const s = st[i];
    const isCur = i === ptr && !finished;
    if (s === 'ok') return <span key={i} className="font-arabic text-[28px] md:text-[32px] leading-[1.9] text-teal">{w.text}</span>;
    if (s === 'peek') return <span key={i} className="font-arabic text-[28px] md:text-[32px] leading-[1.9] text-sun bg-sun-soft rounded-lg px-1">{w.text}</span>;
    if (s === 'skip' || s === 'wrong')
      return (
        <button key={i} onClick={() => playAyah(w.ayah)} title="Dengar bacaan yang benar" className="font-arabic text-[28px] md:text-[32px] leading-[1.6] text-danger bg-danger-soft border border-danger/50 rounded-xl px-2">
          {w.text}
        </button>
      );
    if (mode === 'samar') return <span key={i} className={'font-arabic text-[28px] md:text-[32px] leading-[1.9] text-ink/15 ' + (isCur ? 'underline decoration-coral decoration-2 underline-offset-8' : '')}>{w.text}</span>;
    if (mode === 'awal' && w.first) return <span key={i} className="font-arabic text-[28px] md:text-[32px] leading-[1.9] text-ink/40">{w.text}</span>;
    return <span key={i} aria-label="Kata belum dibaca" className={'inline-block h-[18px] rounded-full ' + (isCur ? 'bg-teal-soft ring-2 ring-teal ring-offset-2 ring-offset-card' : 'bg-line')} style={{ width: Math.max(28, Math.min(130, w.norm.length * 13)) }} />;
  };

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 pb-72">
      <audio ref={audio} preload="none" />
      <header className="flex items-center gap-3 pt-5 pb-3">
        <BackButton to="/setor" />
        <div className="flex-1 min-w-0">
          <p className="kicker text-coral">Setor hafalan</p>
          <h1 className="font-display text-xl md:text-2xl font-bold truncate">
            {data?.namaLatin ?? '…'} · Ayat {from}
            {to > from ? `–${to}` : ''}
          </h1>
        </div>
        <span className="font-display font-bold px-3 py-2 rounded-xl bg-teal-soft">{mmss}</span>
      </header>

      {error && <ErrorBox msg={error} onRetry={retry} />}
      {!data && !error && <Skeleton className="h-80" />}

      {data && (
        <>
          {!finished && (
            <div role="tablist" aria-label="Mode hafalan" className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-card border border-line mb-4">
              {(
                [
                  ['hidden', 'Tersembunyi'],
                  ['awal', 'Kata awal'],
                  ['samar', 'Samar'],
                ] as const
              ).map(([k, l]) => (
                <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={'min-h-[40px] rounded-xl text-xs font-extrabold ' + (mode === k ? 'bg-coral-soft' : 'text-muted')}>
                  {l}
                </button>
              ))}
            </div>
          )}

          {finished && (
            <section className="card p-5 mb-4 text-center">
              <div className="flex justify-center mb-2">
                <Icon name={skip + wrong === 0 ? 'trophy' : 'check'} size={56} />
              </div>
              <p className="font-display text-2xl font-bold">{skip + wrong === 0 ? 'MasyaAllah, lancar!' : 'Setoran selesai'}</p>
              <p className="text-sm text-muted font-semibold mt-1">
                {ayatCount} ayat · +{ayatCount * 5 + (skip + wrong === 0 ? 10 : 0)} XP
              </p>
              <div className="flex flex-wrap gap-2 justify-center mt-4">
                <button
                  className="btn-ghost"
                  onClick={() => {
                    setSt(words.map(() => 'hidden'));
                    matcher.current = { ptr: 0, miss: 0, carry: '' };
                    setPtr(0);
                    setFinished(false);
                    saved.current = false;
                  }}
                >
                  Ulangi setoran
                </button>
                {to < data.jumlahAyat && (
                  <Link className="btn-coral" to={`/setor/${surah}?from=${to + 1}&to=${Math.min(data.jumlahAyat, to + (to - from + 1))}`}>
                    Lanjut ayat berikutnya
                  </Link>
                )}
                <Link className="btn-teal" to="/hafalanku">
                  Lihat Hafalanku
                </Link>
              </div>
            </section>
          )}

          <section aria-label="Mushaf hafalan" className="card px-4 py-2">
            {from === 1 && surah !== 1 && surah !== 9 && (
              <p lang="ar" dir="rtl" className="font-arabic text-center text-2xl leading-loose text-muted border-b border-dashed border-line py-2">
                بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
              </p>
            )}
            {ayahs.map((n) => {
              const idx = words.map((w, i) => ({ w, i })).filter((x) => x.w.ayah === n);
              const allOk = idx.every((x) => st[x.i] === 'ok');
              const hasErr = idx.some((x) => st[x.i] === 'skip' || st[x.i] === 'wrong');
              return (
                <div key={n} className={'py-3 border-b border-dashed border-line last:border-0 ' + (n === curAyah && !finished ? 'bg-bg/60 -mx-4 px-4' : '')}>
                  <div dir="rtl" lang="ar" className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    {idx.map((x) => wordView(x.w, x.i))}
                    <span className="w-8 h-8 shrink-0 rounded-[10px] bg-sun-soft flex items-center justify-center font-display text-sm font-bold" dir="ltr">
                      {n}
                    </span>
                    {allOk && (
                      <span className="mr-auto">
                        <Icon name="check" size={28} label="Ayat benar" />
                      </span>
                    )}
                  </div>
                  {hasErr && (
                    <p className="mt-2 text-xs font-bold text-danger">
                      Ada kata terlewat/salah. Ketuk kata merah untuk mendengar bacaan yang benar.
                    </p>
                  )}
                </div>
              );
            })}
          </section>

          <section aria-label="Ringkasan" className="grid grid-cols-3 gap-2.5 mt-4">
            {[
              [ok, 'Kata benar', 'bg-teal-soft'],
              [skip, 'Terlewat', 'bg-rose-soft'],
              [wrong, 'Salah baca', 'bg-sun-soft'],
            ].map(([n, l, c]) => (
              <div key={l as string} className={'rounded-[20px] p-3 text-center ' + c}>
                <p className="font-display text-2xl font-bold">{n}</p>
                <p className="text-xs font-extrabold">{l}</p>
              </div>
            ))}
          </section>

          {!finished && (
            <section aria-label="Kontrol rekam" className="fixed bottom-0 inset-x-0 md:left-60 lg:left-64 z-40 bg-teal-deep text-white rounded-t-[30px] px-5 pt-4 pb-[calc(20px+env(safe-area-inset-bottom))]">
              <div className="max-w-3xl mx-auto">
                <p className="text-center text-[13px] font-bold text-white/80 min-h-[20px]" aria-live="polite">
                  {err ? err : !supported ? 'Mode cek manual: buka kata satu per satu.' : listening ? interim ? `Terdengar: ${interim}` : `Mendengarkan… lanjut ayat ${curAyah}` : 'Ketuk mic lalu mulai membaca'}
                </p>
                <div className="flex items-center justify-between mt-3">
                  <button onClick={() => reveal('peek')} className="w-[86px] flex flex-col items-center gap-1.5 text-xs font-extrabold">
                    <span className="w-[54px] h-[54px] rounded-[18px] bg-white/10 flex items-center justify-center">
                      <Icon name="eye" size={30} />
                    </span>
                    Intip
                  </button>
                  {supported ? (
                    <button
                      aria-label={listening ? 'Berhenti merekam' : 'Mulai merekam'}
                      aria-pressed={listening}
                      onClick={() => {
                        setErr(null);
                        if (listening) recRef.current?.stop();
                        else recRef.current?.start();
                      }}
                      className={'w-[86px] h-[86px] rounded-full flex items-center justify-center transition ' + (listening ? 'bg-coral shadow-coral ring-8 ring-coral/25 animate-pulse' : 'bg-white')}
                    >
                      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={listening ? '#fff' : '#0F5257'} strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                        {listening ? <rect x="7" y="7" width="10" height="10" rx="2" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>}
                      </svg>
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button className="btn bg-white text-teal-deep" onClick={() => reveal('ok')}>
                        Benar
                      </button>
                      <button className="btn bg-coral text-white" onClick={() => reveal('wrong')}>
                        Salah
                      </button>
                    </div>
                  )}
                  <button onClick={restartAyah} className="w-[86px] flex flex-col items-center gap-1.5 text-xs font-extrabold">
                    <span className="w-[54px] h-[54px] rounded-[18px] bg-white/10 flex items-center justify-center">
                      <Icon name="repeat" size={30} />
                    </span>
                    Ulangi ayat
                  </button>
                </div>
                {supported && (
                  <button onClick={() => reveal('ok')} className="block mx-auto mt-2 text-xs font-bold text-white/70 underline underline-offset-2 min-h-[32px]">
                    Bacaan saya benar tapi tidak terdeteksi
                  </button>
                )}
                <p className="text-center text-[11px] text-white/50 mt-1">Suara dikenali oleh layanan bawaan browser, jadi butuh internet.</p>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
