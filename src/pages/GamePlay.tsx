import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Icon from '../components/Icon';
import { BackButton, ErrorBox, Skeleton } from '../components/ui';
import { buildQuestions, GAME_TYPES, type GameType, type Question, type Scope } from '../lib/game';
import { addXp, setHafal, setState, getState } from '../lib/store';
import { feedbackBenar, feedbackSalah, hasilPesan, sfx } from '../lib/feedback';
import { shareGameResult } from '../lib/sharecard';

const TIMER = 45;

export default function GamePlay() {
  const loc = useLocation();
  const nav = useNavigate();
  const cfg = loc.state as { type: GameType; scope: Scope } | null;
  const [qs, setQs] = useState<Question[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [left, setLeft] = useState(TIMER);
  const [done, setDone] = useState(false);
  const [round, setRound] = useState(0);
  // puzzle
  const [avail, setAvail] = useState<{ w: string; k: number }[]>([]);
  const [chosen, setChosen] = useState<{ w: string; k: number }[]>([]);
  const savedRef = useRef(false);

  useEffect(() => {
    if (!cfg) return;
    let alive = true;
    setQs(null);
    setErr(null);
    setI(0);
    setCorrect(0);
    setDone(false);
    savedRef.current = false;
    buildQuestions(cfg.type, cfg.scope)
      .then((q) => alive && setQs(q))
      .catch((e) => alive && setErr(e.message || 'Gagal memuat soal'));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  const q = qs?.[i];

  useEffect(() => {
    if (!q) return;
    setPicked(null);
    setAnswered(false);
    setLeft(TIMER);
    if (q.puzzle) {
      setAvail(q.puzzle.map((w, k) => ({ w, k })));
      setChosen([]);
    }
  }, [q]);

  const next = useCallback(() => {
    if (!qs) return;
    if (i < qs.length - 1) setI((x) => x + 1);
    else setDone(true);
  }, [i, qs]);

  const answer = useCallback(
    (opt: string | number | null) => {
      if (!q || answered) return;
      setAnswered(true);
      setPicked(opt);
      if (opt !== null && opt === q.answer) {
        setCorrect((c) => c + 1);
        feedbackBenar();
      } else feedbackSalah(opt === null ? 'Waktu habis' : undefined);
      setTimeout(next, opt === q.answer ? 1100 : 2000);
    },
    [q, answered, next],
  );

  useEffect(() => {
    if (!q || answered || done) return;
    if (left <= 0) {
      answer(null);
      return;
    }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [left, q, answered, done, answer]);

  useEffect(() => {
    if (!done || savedRef.current || !cfg || !qs) return;
    savedRef.current = true;
    sfx.selesai();
    const score = correct * 10;
    addXp(score);
    setState((s) => ({ ...s, bestScore: { ...s.bestScore, [cfg.type]: Math.max(s.bestScore[cfg.type] ?? 0, score) } }));
    if (cfg.scope.kind === 'list' && correct >= Math.ceil(qs.length * 0.7)) {
      const nums = [...new Set(qs.map((x) => x.surahNumber))];
      nums.forEach((n) => getState().hafalan[n] && setHafal(n, { lastReview: new Date().toISOString() }));
    }
  }, [done, cfg, qs, correct]);

  if (!cfg) return <Navigate to="/main" replace />;
  const meta = GAME_TYPES.find((g) => g.id === cfg.type)!;
  const arabicOpts = cfg.type === 'sambung_ayat' || cfg.type === 'lengkapi_ayat';

  if (done && qs) {
    const total = qs.length;
    const badge = correct >= Math.ceil(total * 0.9) ? 'Sahabat Quran' : correct >= Math.ceil(total * 0.5) ? 'Pejuang Ayat' : 'Hafizh Pemula';
    const nilai = Math.round((correct / Math.max(1, total)) * 100);
    const pesan = hasilPesan(nilai);
    const share = () => shareGameResult({ game: meta.name, correct, total, xp: correct * 10, name: getState().profile.name, title: pesan.title, sub: pesan.sub });
    return (
      <div className="max-w-md mx-auto px-4 pt-10 pb-16 text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex justify-center">
          <span className="w-24 h-24 rounded-[30px] bg-sun-soft flex items-center justify-center">
            <Icon name="trophy" size={64} />
          </span>
        </motion.div>
        <p className="kicker text-coral mt-5">{meta.name} · selesai</p>
        <h1 className="font-display text-3xl font-bold mt-1">{pesan.title}</h1>
        <p className="text-sm font-semibold text-muted mt-1">{pesan.sub}</p>
        <p className="inline-block mt-3 px-3 py-1 rounded-full bg-teal-soft text-teal text-xs font-extrabold">Gelar: {badge} · Nilai {nilai}</p>
        <div className="grid grid-cols-2 gap-3 mt-6">
          <div className="card p-4">
            <p className="text-xs font-bold text-muted">Jawaban benar</p>
            <p className="font-display text-3xl font-bold">
              {correct}
              <span className="text-lg text-muted">/{total}</span>
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-bold text-muted">XP didapat</p>
            <p className="font-display text-3xl font-bold text-teal">+{correct * 10}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 mt-6">
          <button className="btn-teal min-h-[50px]" onClick={share}>
            <Icon name="share" size={22} />
            Bagikan hasil (WA, IG, dll)
          </button>
          <button className="btn-coral min-h-[50px]" onClick={() => setRound((r) => r + 1)}>
            Main lagi
          </button>
          {cfg.type !== 'asmaul_husna' && (
            <button className="btn-ghost" onClick={() => nav('/main?type=' + cfg.type)}>
              Ganti cakupan
            </button>
          )}
          <Link className="btn-ghost" to="/">
            Ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 pb-16">
      <header className="flex items-center gap-3 pt-5 pb-3">
        <BackButton to={'/main?type=' + cfg.type} />
        <div className="flex-1 min-w-0">
          <p className="kicker text-coral">{meta.name}</p>
          <p className="font-display text-lg font-bold">{qs ? `Soal ${i + 1} dari ${qs.length}` : 'Menyiapkan soal…'}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sun-soft font-display font-bold">
          <Icon name="star" size={20} />
          {correct * 10}
        </span>
      </header>

      {err && <ErrorBox msg={err} onRetry={() => setRound((r) => r + 1)} />}
      {!qs && !err && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}

      {q && qs && (
        <>
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-2.5 rounded-full bg-line overflow-hidden">
              <div className="h-full bg-teal rounded-full transition-all" style={{ width: `${((i + 1) / qs.length) * 100}%` }} />
            </div>
            <span className={'font-display font-bold text-sm w-12 text-right ' + (left <= 5 ? 'text-danger animate-pulse' : 'text-teal')}>{left}s</span>
          </div>

          <section className="card p-5 mb-4 text-center">
            <p className="text-xs font-extrabold text-muted mb-2">
              {q.gameType === 'sambung_ayat' && 'Ayat apa yang datang sesudah ini?'}
              {q.gameType === 'lengkapi_ayat' && 'Kata apa yang hilang?'}
              {q.gameType === 'tebak_ayat' && `Ini ayat ke berapa di surat ${q.surahName}?`}
              {q.gameType === 'tebak_juz' && 'Ayat ini ada di juz berapa?'}
              {q.gameType === 'tebak_surat' && 'Ayat ini dari surat apa?'}
              {q.gameType === 'puzzle_ayat' && `Susun kata-kata ini menjadi ayat${q.partial ? ' (potongan awal ayat)' : ''}`}
              {q.ask}
            </p>
            {q.gameType !== 'puzzle_ayat' && q.text && (
              <p lang="ar" dir="rtl" className={'font-arabic leading-[2.1] ' + (q.gameType === 'tebak_arti' || q.gameType === 'asmaul_husna' ? 'text-[44px] md:text-[52px] text-teal' : 'text-[26px] md:text-[30px]')}>
                {q.text}
              </p>
            )}
            {q.latin && <p className={'font-display font-bold ' + (q.text ? 'text-lg' : 'text-2xl md:text-3xl py-4')}>{q.latin}</p>}
            {q.gameType !== 'tebak_arti' && q.gameType !== 'asmaul_husna' && (
            <div className="flex flex-wrap justify-center gap-1.5 mt-3 text-[11px] font-bold text-muted">
              {q.gameType !== 'tebak_surat' && <span className="px-2 py-1 rounded-lg bg-bg">{q.surahName}</span>}
              {q.gameType !== 'tebak_juz' && <span className="px-2 py-1 rounded-lg bg-bg">Juz {q.juz}</span>}
              {q.gameType !== 'tebak_ayat' && <span className="px-2 py-1 rounded-lg bg-bg">Ayat {q.ayah}</span>}
            </div>
            )}
          </section>

          {q.puzzle ? (
            <div className="flex flex-col gap-3">
              <div dir="rtl" className={'min-h-[96px] p-3 rounded-3xl border-2 border-dashed flex flex-wrap gap-2 justify-center items-center ' + (answered ? (picked === q.answer ? 'border-teal bg-teal-soft' : 'border-danger bg-danger-soft') : 'border-line')}>
                {!chosen.length && <span className="text-sm text-muted" dir="ltr">Ketuk kata di bawah sesuai urutan</span>}
                {chosen.map((c, idx) => (
                  <button
                    key={c.k}
                    disabled={answered}
                    onClick={() => {
                      setChosen((x) => x.filter((_, j) => j !== idx));
                      setAvail((x) => [...x, c]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-card border border-line font-arabic text-xl"
                  >
                    {c.w}
                  </button>
                ))}
              </div>
              {!answered && avail.length > 0 && (
                <div dir="rtl" className="p-3 rounded-3xl bg-card border border-line flex flex-wrap gap-2 justify-center">
                  {avail.map((c, idx) => (
                    <button
                      key={c.k}
                      onClick={() => {
                        sfx.tap();
                        setAvail((x) => x.filter((_, j) => j !== idx));
                        setChosen((x) => [...x, c]);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-teal-soft font-arabic text-xl"
                    >
                      {c.w}
                    </button>
                  ))}
                </div>
              )}
              {answered && picked !== q.answer && (
                <div className="p-4 rounded-3xl bg-teal-soft text-center">
                  <p className="text-xs font-extrabold text-teal mb-1">Urutan yang benar</p>
                  <p lang="ar" dir="rtl" className="font-arabic text-2xl leading-loose">
                    {q.answer}
                  </p>
                </div>
              )}
              {!answered && !avail.length && (
                <button className="btn-coral min-h-[50px]" onClick={() => answer(chosen.map((c) => c.w).join(' '))}>
                  Cek jawaban
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {q.options.map((o, idx) => {
                let cls = 'bg-card border-line hover:border-teal';
                if (answered) {
                  if (o === q.answer) cls = 'bg-teal text-white border-teal';
                  else if (o === picked) cls = 'bg-danger text-white border-danger';
                  else cls = 'bg-card border-line opacity-50';
                }
                return (
                  <motion.button
                    key={idx}
                    whileTap={!answered ? { scale: 0.98 } : {}}
                    disabled={answered}
                    onClick={() => answer(o)}
                    dir={arabicOpts ? 'rtl' : 'ltr'}
                    lang={arabicOpts ? 'ar' : undefined}
                    className={'w-full min-h-[56px] px-4 py-2 rounded-2xl border-2 font-bold flex items-center justify-between gap-2 transition ' + cls + (arabicOpts ? ' font-arabic text-2xl leading-[2] text-right' : ' text-base')}
                  >
                    <span>{q.gameType === 'tebak_ayat' ? `Ayat ${o}` : q.gameType === 'tebak_juz' ? `Juz ${o}` : o}</span>
                  </motion.button>
                );
              })}
              {answered && picked === null && <p className="text-center text-sm font-bold text-danger">Waktu habis!</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
