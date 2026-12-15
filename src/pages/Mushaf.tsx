import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Sheet } from '../components/ui';
import MushafPage, { type Decorate } from '../components/MushafPage';
import { ayahEnd, fetchPage, pageOf, surahArabic, SURAH_LATIN as SURAH_NAMES, TOTAL_PAGES, type PageAyah } from '../lib/mushaf';
import { QORI, ayahAudioAsync, fetchSurah, fetchTafsir, qoriName } from '../lib/quran';
import { shareAyatCard } from '../lib/sharecard';
import { recordPageRead, setProfile, setState, useStore } from '../lib/store';
import { sfx, toast } from '../lib/feedback';

function useWide() {
  const q = '(min-width: 1180px)';
  const [w, setW] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const h = () => setW(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return w;
}

/** /mushaf/surah/:s?ayat= → buka halaman tempat ayat itu berada. */
export function MushafGo() {
  const { surah } = useParams();
  const [params] = useSearchParams();
  const [page, setPage] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    pageOf(Number(surah), Number(params.get('ayat')) || 1)
      .then(setPage)
      .catch(() => setErr(true));
  }, [surah, params]);
  if (err) return <Navigate to={`/quran/${surah}`} replace />;
  if (page) return <Navigate to={`/mushaf/${page}?hl=${surah}:${params.get('ayat') || 1}`} replace />;
  return <div className="min-h-screen flex items-center justify-center text-sm text-muted">Membuka mushaf…</div>;
}

export default function Mushaf() {
  const { page: pp } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const page = Math.min(TOTAL_PAGES, Math.max(1, Number(pp) || 1));
  const wide = useWide();
  const pages = wide ? (page % 2 === 1 ? [page, page + 1] : [page - 1, page]).filter((x) => x >= 1 && x <= TOTAL_PAGES) : [page];
  const qori = useStore((s) => s.profile.qori);
  const bookmarks = useStore((s) => s.bookmarks);
  const tikrar = useStore((s) => !!s.profile.tikrar);

  const [sel, setSel] = useState<PageAyah | null>(null);
  const [hl, setHl] = useState<string | null>(params.get('hl'));
  const [playing, setPlaying] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hide, setHide] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [qSheet, setQSheet] = useState(false);
  const [jump, setJump] = useState(false);
  const [rep, setRep] = useState(3);
  const [blockPlay, setBlockPlay] = useState<number | null>(null);
  const [detail, setDetail] = useState<{ a: PageAyah; arab?: string; arti?: string; tafsir?: string; err?: boolean } | null>(null);
  const [first, setFirst] = useState<PageAyah | null>(null);
  const groupsRef = useRef(new Map<number, Map<string, number> | null>());
  const audio = useRef<HTMLAudioElement>(null);
  const queue = useRef<PageAyah[]>([]);
  const qi = useRef(0);
  const continueFrom = useRef<string | null>(null);

  const go = useCallback((p: number) => nav(`/mushaf/${Math.min(TOTAL_PAGES, Math.max(1, p))}`, { replace: true }), [nav]);
  const step = wide ? 2 : 1;
  const nextPage = () => go(wide ? Math.max(...pages) + 1 : page + 1);
  const prevPage = () => go(wide ? Math.min(...pages) - step : page - 1);
  const onGroups = useCallback((p: number, g: Map<string, number> | null) => groupsRef.current.set(p, g), []);

  // simpan terakhir dibaca + muat halaman berikutnya lebih dulu
  useEffect(() => {
    fetchPage(pages[0])
      .then((d) => {
        const a = d.ayahs[0];
        setFirst(a);
        setState((s) => ({ ...s, lastRead: { surah: a.surah, ayah: a.ayah, name: a.surahLatin, page } }));
      })
      .catch(() => {});
    if (page < TOTAL_PAGES) fetchPage(Math.min(TOTAL_PAGES, Math.max(...pages) + 1)).catch(() => {});
    setRevealed(new Set());
    setBlockPlay(null);
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, step]);

  // tilawah: halaman dianggap dibaca setelah terbuka 20 detik
  useEffect(() => {
    const t = setTimeout(() => {
      let khatam = false;
      pages.forEach((pg) => {
        if (recordPageRead(pg) === 'khatam') khatam = true;
      });
      if (khatam) {
        sfx.selesai();
        toast('Alhamdulillah, khatam Al-Qur’an!', 'ok', 'Semoga Allah terima tilawahmu. Bagikan kartu khatam di menu Tilawah.');
      }
    }, 20000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, step]);

  useEffect(() => {
    if (!hl) return;
    const t = setTimeout(() => setHl(null), 4000);
    return () => clearTimeout(t);
  }, [hl]);

  // keyboard (laptop): panah kiri = halaman berikutnya (arah mushaf)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft') nextPage();
      if (e.key === 'ArrowRight') prevPage();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // geser (swipe): ke kanan = halaman berikutnya, seperti membuka mushaf
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx > 0 ? nextPage : prevPage)();
  };

  // ---------- audio ----------
  const playIndex = async (i: number) => {
    const a = queue.current[i];
    if (!audio.current || !a) return;
    qi.current = i;
    setPlaying(a.key);
    try {
      audio.current.src = await ayahAudioAsync(a.surah, a.ayah, qori);
      await audio.current.play();
    } catch {
      setIsPlaying(false);
    }
  };

  const pageAyahs = async () => (await Promise.all(pages.map((p) => fetchPage(p).then((d) => d.ayahs).catch(() => [] as PageAyah[])))).flat().filter((a, i, all) => all.findIndex((x) => x.key === a.key) === i);

  const startFrom = async (a: PageAyah | null, skipKey?: string | null) => {
    setBlockPlay(null);
    let all = await pageAyahs();
    if (skipKey) all = all.filter((x) => x.key !== skipKey);
    queue.current = all;
    const at = a ? all.findIndex((x) => x.key === a.key) : 0;
    playIndex(Math.max(0, at));
  };

  /** Putar satu blok Tikrar berulang-ulang. */
  const playBlock = async (g: number) => {
    const all = await pageAyahs();
    const list = all.filter((a) => groupsRef.current.get(a.page)?.get(a.key) === g);
    if (!list.length) return;
    queue.current = Array.from({ length: rep }, () => list).flat();
    setBlockPlay(g);
    playIndex(0);
  };

  const onEnded = () => {
    const nx = qi.current + 1;
    if (queue.current[nx]) playIndex(nx);
    else if (blockPlay === null && Math.max(...pages) < TOTAL_PAGES) {
      continueFrom.current = playing;
      nextPage();
    } else {
      setPlaying(null);
      setBlockPlay(null);
    }
  };

  // lanjut otomatis ke halaman berikutnya (lewati ayat yang baru selesai diputar)
  useEffect(() => {
    if (continueFrom.current === null) return;
    const skip = continueFrom.current;
    continueFrom.current = null;
    startFrom(null, skip);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const togglePlay = () => {
    if (!audio.current) return;
    if (isPlaying) audio.current.pause();
    else if (playing && audio.current.src) audio.current.play().catch(() => {});
    else startFrom(null);
  };

  const stopAudio = () => {
    audio.current?.pause();
    setPlaying(null);
    setBlockPlay(null);
  };

  // ---------- aksi ayat ----------
  const onTap = (a: PageAyah) => {
    if (hide && !revealed.has(a.key)) {
      setRevealed((r) => new Set(r).add(a.key));
      return;
    }
    setSel(a);
  };
  const marked = sel ? bookmarks.some((b) => b.surah === sel.surah && b.ayah === sel.ayah) : false;
  const toggleMark = () =>
    sel &&
    setState((s) => ({
      ...s,
      bookmarks: marked ? s.bookmarks.filter((b) => !(b.surah === sel.surah && b.ayah === sel.ayah)) : [{ surah: sel.surah, ayah: sel.ayah, name: sel.surahLatin }, ...s.bookmarks],
    }));

  const openDetail = async (a: PageAyah) => {
    setSel(null);
    setDetail({ a });
    try {
      const [d, t] = await Promise.all([fetchSurah(a.surah), fetchTafsir(a.surah).catch(() => ({}) as Record<number, string>)]);
      const ay = d.ayat.find((x) => x.nomorAyat === a.ayah);
      setDetail({ a, arab: ay?.teksArab, arti: ay?.teksIndonesia, tafsir: t[a.ayah] });
    } catch {
      setDetail({ a, err: true });
    }
  };

  const share = async (a: PageAyah) => {
    setSel(null);
    try {
      const d = await fetchSurah(a.surah);
      const ay = d.ayat.find((x) => x.nomorAyat === a.ayah);
      if (ay) shareAyatCard({ arab: ay.teksArab, arti: ay.teksIndonesia, ref: `QS. ${d.namaLatin}: ${a.ayah}` });
    } catch {
      /* offline */
    }
  };

  const selKey = sel ? sel.key : hl;
  const decorate: Decorate = (w, seg, data) => {
    const a = data.ayahs.find((x) => x.key === seg.key)!;
    const hidden = hide && !revealed.has(seg.key) && w !== null;
    const st = playing === seg.key ? ' play' : selKey === seg.key ? ' sel' : '';
    return { cls: st + (hidden ? ' mushaf-hidden' : ''), onTap: () => onTap(a), label: w ? undefined : `Ayat ${seg.ayah} surat ${a.surahLatin}` };
  };

  return (
    <div className="min-h-screen bg-[#EFE9DA] dark:bg-bg pb-28" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <audio ref={audio} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onEnded={onEnded} preload="none" />

      <header className="sticky top-0 z-30 bg-[#EFE9DA]/95 dark:bg-bg/95 backdrop-blur border-b border-black/5">
        <div className="max-w-[1320px] mx-auto px-3 md:px-6 h-[60px] flex items-center gap-2">
          <Link to="/quran" aria-label="Kembali ke daftar surat" className="w-11 h-11 rounded-2xl bg-card border border-line flex items-center justify-center shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </Link>
          <button onClick={() => setJump(true)} className="flex-1 min-w-0 text-left" aria-label="Pindah halaman atau surat">
            <span className="block font-display text-lg font-bold truncate leading-tight">{first ? first.surahLatin : 'Mushaf'} ▾</span>
            <span className="block text-xs font-bold text-muted">
              Juz {first?.juz ?? '…'} · Halaman {pages.join('–')}
            </span>
          </button>
          <button
            aria-label="Blok warna Tikrar"
            aria-pressed={tikrar}
            onClick={() => setProfile({ tikrar: !tikrar })}
            className={'h-11 px-3 rounded-2xl border text-xs font-extrabold flex items-center gap-1.5 ' + (tikrar ? 'bg-teal text-white border-teal' : 'bg-card border-line')}
          >
            <span className="grid grid-cols-2 gap-[2px]" aria-hidden>
              {[0, 1, 2, 3].map((g) => (
                <span key={g} className={`w-[7px] h-[7px] rounded-[2px] tk-dot-${g}`} />
              ))}
            </span>
            <span className="hidden sm:inline">Tikrar</span>
          </button>
          <button aria-label="Mode hafalan: sembunyikan ayat" aria-pressed={hide} onClick={() => { setHide(!hide); setRevealed(new Set()); }} className={'h-11 px-3 rounded-2xl border text-xs font-extrabold flex items-center gap-1.5 ' + (hide ? 'bg-coral text-white border-coral' : 'bg-card border-line')}>
            <Icon name="eye" size={22} />
            <span className="hidden sm:inline">{hide ? 'Mode hafalan' : 'Sembunyikan'}</span>
          </button>
          {first && (
            <Link to={`/quran/${first.surah}?ayat=${first.ayah}`} onClick={() => setProfile({ readMode: 'ayat' })} className="h-11 px-3 rounded-2xl bg-card border border-line text-xs font-extrabold hidden min-[400px]:flex items-center">
              Terjemah
            </Link>
          )}
        </div>
      </header>

      {hide && <p className="text-center text-xs font-bold text-coral-ink bg-coral-soft py-2">Mode hafalan: ayat disamarkan. Baca dari hafalan, ketuk ayat untuk membuka.</p>}

      {tikrar && (
        <div className="max-w-[1320px] mx-auto px-3 md:px-6 pt-3">
          <div className="max-w-[600px] mx-auto flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-extrabold text-muted shrink-0">Ulang blok:</span>
            {[0, 1, 2, 3].map((g) => (
              <button
                key={g}
                onClick={() => (blockPlay === g ? stopAudio() : playBlock(g))}
                className={'chip shrink-0 gap-1.5 ' + (blockPlay === g ? 'bg-teal text-white border-teal' : 'bg-card border-line')}
              >
                <span className={`w-2.5 h-2.5 rounded-full tk-dot-${g}`} aria-hidden />
                {blockPlay === g ? '■ Blok ' + (g + 1) : 'Blok ' + (g + 1)}
              </button>
            ))}
            <button onClick={() => setRep(rep === 1 ? 3 : rep === 3 ? 5 : rep === 5 ? 10 : 1)} className="chip shrink-0 bg-card border-line" aria-label={`Diulang ${rep} kali, ketuk untuk ganti`}>
              ×{rep}
            </button>
          </div>
        </div>
      )}

      <main className="max-w-[1320px] mx-auto px-2 md:px-6 pt-3">
        <div dir="rtl" className="flex gap-4 items-start">
          {pages.map((p) => (
            <MushafPage key={p} page={p} decorate={decorate} tikrar={tikrar} onGroups={onGroups} />
          ))}
        </div>
      </main>

      <nav aria-label="Kontrol mushaf" className="fixed bottom-0 inset-x-0 md:left-60 lg:left-64 z-40 bg-card border-t border-line rounded-t-3xl shadow-[0_-6px_20px_rgb(15_82_87/0.08)] pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-3xl mx-auto px-3 h-[76px] flex items-center gap-2">
          <button aria-label="Halaman berikutnya" onClick={nextPage} disabled={Math.max(...pages) >= TOTAL_PAGES} className="w-11 h-11 rounded-2xl bg-bg flex items-center justify-center disabled:opacity-30">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <button onClick={() => setQSheet(true)} className="flex-1 min-w-0 h-12 px-3 rounded-2xl bg-bg text-left flex items-center gap-2">
            <Icon name="mic" size={24} />
            <span className="min-w-0">
              <span className="block text-[11px] font-bold text-muted leading-none">Qori</span>
              <span className="block text-sm font-extrabold truncate">{qoriName(qori)}</span>
            </span>
          </button>
          <button aria-label={isPlaying ? 'Jeda murottal' : 'Putar murottal halaman ini'} onClick={togglePlay} className="w-14 h-14 rounded-full bg-coral shadow-coral flex items-center justify-center shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff" aria-hidden>
              {isPlaying ? (
                <>
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </>
              ) : (
                <path d="M8 5v14l11-7z" />
              )}
            </svg>
          </button>
          {playing && (
            <button aria-label="Hentikan" onClick={stopAudio} className="w-11 h-11 rounded-2xl bg-bg font-bold text-lg">
              ■
            </button>
          )}
          <button aria-label="Halaman sebelumnya" onClick={prevPage} disabled={Math.min(...pages) <= 1} className="w-11 h-11 rounded-2xl bg-bg flex items-center justify-center disabled:opacity-30">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </nav>

      {/* aksi ayat */}
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `QS. ${sel.surahLatin}: ${sel.ayah}` : ''}>
        {sel && (
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-coral col-span-2" onClick={() => { const a = sel; setSel(null); startFrom(a); }}>
              <Icon name="play" size={22} />
              Putar dari ayat ini
            </button>
            <button className="btn-ghost" onClick={() => openDetail(sel)}>Terjemah & tafsir</button>
            <button className={'btn border ' + (marked ? 'bg-sun-soft border-sun' : 'bg-card border-line')} onClick={toggleMark}>
              {marked ? 'Hapus tanda' : 'Tandai ayat'}
            </button>
            <button className="btn-ghost" onClick={() => share(sel)}>Bagikan kartu</button>
            <Link className="btn-ghost" to={`/setor?mode=hafal`} onClick={() => setState((s) => ({ ...s, setorTarget: { surah: sel.surah, from: sel.ayah, to: Math.min(sel.surahAyahs, sel.ayah + s.profile.dailyTarget - 1), name: sel.surahLatin } }))}>
              Hafalkan dari sini
            </Link>
          </div>
        )}
      </Sheet>

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail ? `QS. ${detail.a.surahLatin}: ${detail.a.ayah}` : ''}>
        {detail && (
          <div className="flex flex-col gap-3">
            <p lang="ar" dir="rtl" className="font-hafs text-[26px] leading-[2.1] text-right">
              {detail.a.text} <span className="mw-end">{ayahEnd(detail.a.ayah)}</span>
            </p>
            {detail.err && <p className="text-sm text-danger font-semibold">Gagal memuat. Periksa koneksi internet.</p>}
            {!detail.err && !detail.arti && <p className="text-sm text-muted">Memuat terjemah…</p>}
            {detail.arti && (
              <div>
                <p className="kicker text-teal mb-1">Terjemah</p>
                <p className="text-sm font-semibold leading-relaxed">{detail.arti}</p>
              </div>
            )}
            {detail.tafsir && (
              <div>
                <p className="kicker text-teal mb-1">Tafsir Kemenag</p>
                <p className="text-sm leading-relaxed whitespace-pre-line">{detail.tafsir}</p>
              </div>
            )}
          </div>
        )}
      </Sheet>

      <Sheet open={qSheet} onClose={() => setQSheet(false)} title="Pilih qori / syekh">
        <div className="flex flex-col gap-1.5 max-h-[60vh] overflow-y-auto pr-1">
          {QORI.map((q) => (
            <button
              key={q.id}
              onClick={() => {
                setProfile({ qori: q.id });
                setQSheet(false);
                if (playing) setTimeout(() => playIndex(qi.current), 50);
              }}
              className={'text-left min-h-[48px] px-3 py-2 rounded-xl border text-sm font-bold ' + (qori === q.id ? 'bg-teal-soft border-teal' : 'border-line')}
            >
              {q.name}
              {q.note && <span className="block text-[11px] font-semibold text-muted">{q.note}</span>}
            </button>
          ))}
        </div>
      </Sheet>

      <JumpSheet open={jump} onClose={() => setJump(false)} page={page} />
    </div>
  );
}

function JumpSheet({ open, onClose, page }: { open: boolean; onClose: () => void; page: number }) {
  const nav = useNavigate();
  const [p, setP] = useState(String(page));
  const [q, setQ] = useState('');
  const norm = (x: string) => x.toLowerCase().replace(/[-'\s]/g, '');
  const list = useMemo(
    () => Array.from({ length: 114 }, (_, i) => ({ nomor: i + 1, latin: SURAH_NAMES[i] })).filter((s) => !q || norm(s.latin).includes(norm(q)) || String(s.nomor) === q),
    [q],
  );
  return (
    <Sheet open={open} onClose={onClose} title="Pindah ke…">
      <form
        className="flex gap-2 mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
          nav(`/mushaf/${Math.min(TOTAL_PAGES, Math.max(1, Number(p) || 1))}`, { replace: true });
        }}
      >
        <label className="flex-1 text-xs font-bold text-muted">
          Halaman (1–604)
          <input type="number" min={1} max={TOTAL_PAGES} value={p} onChange={(e) => setP(e.target.value)} className="block w-full min-h-[46px] mt-1 px-3 rounded-xl border border-line bg-bg text-ink font-bold" />
        </label>
        <button className="btn-teal self-end">Buka</button>
      </form>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari surat…" aria-label="Cari surat" className="w-full min-h-[44px] px-3 rounded-xl border border-line bg-bg text-sm font-semibold mb-2" />
      <div className="flex flex-col gap-1 max-h-[45vh] overflow-y-auto">
        {list.map((s) => (
          <button key={s.nomor} onClick={() => { onClose(); nav(`/mushaf/surah/${s.nomor}`, { replace: true }); }} className="flex items-center justify-between min-h-[44px] px-3 rounded-xl hover:bg-bg text-left">
            <span className="font-bold text-sm">
              {s.nomor}. {s.latin}
            </span>
            <span className="font-hafs text-lg text-teal">{surahArabic(s.nomor)}</span>
          </button>
        ))}
      </div>
      <p className="text-[11px] text-muted mt-3 leading-snug">Mushaf Madinah 15 baris, tata letak cetakan 1405 H (Hafs). Font mushaf: King Fahd Complex (KFGQPC). Data letak: Quran.com via mushaf-layout; nama surat: quran-text (CC BY 4.0).</p>
    </Sheet>
  );
}

