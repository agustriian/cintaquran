import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Sheet } from '../components/ui';
import { fetchPage, pageOf, TOTAL_PAGES, type PageAyah } from '../lib/mushaf';
import { QORI, ayahAudioAsync, fetchSurah, fetchTafsir, qoriName, toArabicNumber } from '../lib/quran';
import { shareAyatCard } from '../lib/sharecard';
import { setProfile, setState, useStore } from '../lib/store';
import { useSurahList } from '../lib/hooks';

function usePage(n: number | null) {
  const [data, setData] = useState<PageAyah[] | null>(null);
  const [err, setErr] = useState(false);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!n) return;
    let alive = true;
    setData(null);
    setErr(false);
    fetchPage(n)
      .then((d) => alive && setData(d))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [n, k]);
  return { data, err, retry: () => setK((x) => x + 1) };
}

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

const key = (a: PageAyah) => `${a.surah}:${a.ayah}`;

function MushafPage({ page, sel, playing, hide, revealed, onTap }: { page: number; sel: string | null; playing: string | null; hide: boolean; revealed: Set<string>; onTap: (a: PageAyah) => void }) {
  const { data, err, retry } = usePage(page);
  const first = data?.[0];

  // kelompokkan ayat: kepala surat memisahkan paragraf
  const blocks = useMemo(() => {
    if (!data) return [];
    const out: { header?: PageAyah; ayahs: PageAyah[] }[] = [];
    let cur: { header?: PageAyah; ayahs: PageAyah[] } = { ayahs: [] };
    data.forEach((a) => {
      if (a.ayah === 1) {
        if (cur.ayahs.length || cur.header) out.push(cur);
        cur = { header: a, ayahs: [] };
      }
      cur.ayahs.push(a);
    });
    out.push(cur);
    return out;
  }, [data]);

  return (
    <article aria-label={`Halaman ${page}`} className="mushaf-paper relative flex-1 min-w-0 max-w-[640px] mx-auto w-full rounded-[18px] p-2.5 md:p-3">
      <div className="mushaf-frame rounded-[12px] px-3.5 md:px-6 pt-3 pb-2 min-h-[calc(100vh-190px)] md:min-h-[760px] flex flex-col">
        <div dir="rtl" className="flex items-center justify-between text-[13px] md:text-sm font-quran text-teal mb-1">
          <span>{first?.surahName ?? ''}</span>
          <span>الجزء {first ? toArabicNumber(first.juz) : ''}</span>
        </div>

        {err && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-16">
            <p className="text-sm font-bold">Halaman belum bisa dimuat.</p>
            <p className="text-xs text-muted">Periksa internet. Halaman yang pernah dibuka tersimpan untuk offline.</p>
            <button className="btn-teal" onClick={retry}>
              Coba lagi
            </button>
          </div>
        )}
        {!data && !err && (
          <div className="flex-1 flex flex-col gap-4 py-6">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="h-5 rounded-full bg-line/70 animate-pulse" />
            ))}
          </div>
        )}

        {data && (
          <div dir="rtl" lang="ar" className="flex-1 font-quran text-ink" style={{ fontSize: 'clamp(21px, 5.6vw, 29px)', lineHeight: 2.15 }}>
            {blocks.map((b, bi) => (
              <Fragment key={bi}>
                {b.header && (
                  <div className="my-2 select-none">
                    <div className="surah-banner mx-auto flex items-center justify-center rounded-[10px] py-1.5">
                      <span className="text-[0.95em] text-teal-deep dark:text-ink">{b.header.surahName}</span>
                    </div>
                    {b.header.surah !== 1 && b.header.surah !== 9 && <p className="text-center text-[0.95em] mt-1">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>}
                  </div>
                )}
                <p className="text-justify" style={{ textAlignLast: b === blocks[blocks.length - 1] ? 'center' : 'auto' }}>
                  {b.ayahs.map((a) => {
                    const k = key(a);
                    const hidden = hide && !revealed.has(k);
                    return (
                      <span
                        key={k}
                        role="button"
                        tabIndex={0}
                        aria-label={`Ayat ${a.ayah} surat ${a.surahLatin}`}
                        onClick={() => onTap(a)}
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onTap(a)}
                        className={'cursor-pointer rounded-md transition-colors ' + (playing === k ? 'bg-teal-soft' : sel === k ? 'bg-coral-soft' : 'hover:bg-sun-soft/60')}
                      >
                        <span className={hidden ? 'mushaf-hidden' : ''}>{a.text}</span>
                        <span className="text-teal mx-0.5 whitespace-nowrap">{'۝' + toArabicNumber(a.ayah)}</span>{' '}
                      </span>
                    );
                  })}
                </p>
              </Fragment>
            ))}
          </div>
        )}

        <div className="text-center text-xs font-bold text-muted mt-1">{page}</div>
      </div>
    </article>
  );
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
  const { data: surahs } = useSurahList();

  const [sel, setSel] = useState<PageAyah | null>(null);
  const [hl, setHl] = useState<string | null>(params.get('hl'));
  const [playing, setPlaying] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hide, setHide] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [qSheet, setQSheet] = useState(false);
  const [jump, setJump] = useState(false);
  const [detail, setDetail] = useState<{ a: PageAyah; arti?: string; tafsir?: string; err?: boolean } | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const queue = useRef<PageAyah[]>([]);
  const continueFrom = useRef<'next-page' | null>(null);

  const go = useCallback((p: number) => nav(`/mushaf/${Math.min(TOTAL_PAGES, Math.max(1, p))}`, { replace: true }), [nav]);
  const step = wide ? 2 : 1;
  const nextPage = () => go(wide ? Math.max(...pages) + 1 : page + 1);
  const prevPage = () => go(wide ? Math.min(...pages) - step : page - 1);

  // simpan terakhir dibaca + muat halaman berikutnya lebih dulu
  useEffect(() => {
    fetchPage(page).then((d) => {
      const a = d[0];
      setState((s) => ({ ...s, lastRead: { surah: a.surah, ayah: a.ayah, name: a.surahLatin, page } }));
    }).catch(() => {});
    if (page < TOTAL_PAGES) fetchPage(page + step).catch(() => {});
    setRevealed(new Set());
    window.scrollTo({ top: 0 });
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

  // ---------- audio per halaman ----------
  const playAyah = async (a: PageAyah) => {
    if (!audio.current) return;
    setPlaying(key(a));
    try {
      audio.current.src = await ayahAudioAsync(a.surah, a.ayah, qori);
      await audio.current.play();
    } catch {
      setIsPlaying(false);
    }
  };

  const startFrom = async (a: PageAyah | null) => {
    const all = (await Promise.all(pages.map((p) => fetchPage(p).catch(() => [] as PageAyah[])))).flat();
    queue.current = all;
    const startAt = a ? all.findIndex((x) => key(x) === key(a)) : 0;
    if (all[Math.max(0, startAt)]) playAyah(all[Math.max(0, startAt)]);
  };

  const onEnded = () => {
    const i = queue.current.findIndex((x) => key(x) === playing);
    const nx = queue.current[i + 1];
    if (nx) playAyah(nx);
    else if (Math.max(...pages) < TOTAL_PAGES) {
      continueFrom.current = 'next-page';
      nextPage();
    } else setPlaying(null);
  };

  // lanjut otomatis ke halaman berikutnya
  useEffect(() => {
    if (continueFrom.current !== 'next-page') return;
    continueFrom.current = null;
    startFrom(null);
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
  };

  // ---------- aksi ayat ----------
  const onTap = (a: PageAyah) => {
    if (hide && !revealed.has(key(a))) {
      setRevealed((r) => new Set(r).add(key(a)));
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
      const [d, t] = await Promise.all([fetchSurah(a.surah), fetchTafsir(a.surah).catch(() => ({} as Record<number, string>))]);
      setDetail({ a, arti: d.ayat.find((x) => x.nomorAyat === a.ayah)?.teksIndonesia, tafsir: t[a.ayah] });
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

  const latinName = (n: number, fallback: string) => surahs?.find((s) => s.nomor === n)?.namaLatin ?? fallback;
  const [first, setFirst] = useState<PageAyah | null>(null);
  useEffect(() => {
    fetchPage(pages[0]).then((d) => setFirst(d[0])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages.join(',')]);

  const selKey = sel ? key(sel) : hl;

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
            <span className="block font-display text-lg font-bold truncate leading-tight">{first ? latinName(first.surah, first.surahLatin) : 'Mushaf'} ▾</span>
            <span className="block text-xs font-bold text-muted">
              Juz {first?.juz ?? '…'} · Halaman {pages.join('–')}
            </span>
          </button>
          <button aria-label="Mode hafalan: sembunyikan ayat" aria-pressed={hide} onClick={() => { setHide(!hide); setRevealed(new Set()); }} className={'h-11 px-3 rounded-2xl border text-xs font-extrabold flex items-center gap-1.5 ' + (hide ? 'bg-coral text-white border-coral' : 'bg-card border-line')}>
            <Icon name="eye" size={22} />
            <span className="hidden sm:inline">{hide ? 'Mode hafalan' : 'Sembunyikan'}</span>
          </button>
          {first && (
            <Link to={`/quran/${first.surah}?ayat=${first.ayah}`} onClick={() => setProfile({ readMode: 'ayat' })} className="h-11 px-3 rounded-2xl bg-card border border-line text-xs font-extrabold flex items-center">
              Terjemah
            </Link>
          )}
        </div>
      </header>

      {hide && <p className="text-center text-xs font-bold text-coral-ink bg-coral-soft py-2">Mode hafalan: ayat disamarkan. Baca dari hafalan, ketuk ayat untuk membuka.</p>}

      <main className="max-w-[1320px] mx-auto px-2 md:px-6 pt-3">
        <div dir="rtl" className="flex gap-4 items-stretch">
          {pages.map((p) => (
            <MushafPage key={p} page={p} sel={selKey} playing={playing} hide={hide} revealed={revealed} onTap={onTap} />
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
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `QS. ${latinName(sel.surah, sel.surahLatin)}: ${sel.ayah}` : ''}>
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

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail ? `QS. ${latinName(detail.a.surah, detail.a.surahLatin)}: ${detail.a.ayah}` : ''}>
        {detail && (
          <div className="flex flex-col gap-3">
            <p lang="ar" dir="rtl" className="font-quran text-[26px] leading-[2.1] text-right">
              {detail.a.text}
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
                if (playing) {
                  const cur = queue.current.find((x) => key(x) === playing);
                  if (cur) setTimeout(() => startFrom(cur), 50);
                }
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
  const { data } = useSurahList();
  const [p, setP] = useState(String(page));
  const [q, setQ] = useState('');
  const list = (data ?? []).filter((s) => !q || s.namaLatin.toLowerCase().replace(/[-'\s]/g, '').includes(q.toLowerCase().replace(/[-'\s]/g, '')) || String(s.nomor) === q);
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
              {s.nomor}. {s.namaLatin}
            </span>
            <span className="font-arabic text-lg text-teal">{s.nama}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
