import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Sheet } from '../components/ui';
import { ayahEnd, basmalahWords, fetchPage, pageOf, surahArabic, SURAH_LATIN as SURAH_NAMES, TIKRAR_BLOCKS, TOTAL_PAGES, type MushafPageData, type PageAyah } from '../lib/mushaf';
import { QORI, ayahAudioAsync, fetchSurah, fetchTafsir, qoriName } from '../lib/quran';
import { shareAyatCard } from '../lib/sharecard';
import { setProfile, setState, useStore } from '../lib/store';

function usePage(n: number) {
  const [data, setData] = useState<MushafPageData | null>(null);
  const [err, setErr] = useState(false);
  const [k, setK] = useState(0);
  useEffect(() => {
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

let fontReady: Promise<unknown> | null = null;
const loadFont = () => (fontReady ??= document.fonts ? document.fonts.load('20px "KFGQPC Hafs"').catch(() => null) : Promise.resolve());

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

const LINE_H = 1.95; // tinggi baris (× ukuran huruf)
const MIN_GAP = 0.16; // jarak minimal antarkata (em)
const BASE_FS = 20; // ukuran ukur
const MAX_FS = 34;
const REF_EM = 19; // lebar baris penuh standar (em)

/** Bagi ayat di halaman jadi 4 blok (ala Tikrar), batas blok selalu di akhir ayat. */
function tikrarGroups(d: MushafPageData): Map<string, number> | null {
  const counts: [string, number][] = [];
  d.lines.forEach((l) => {
    if (l.type !== 'text') return;
    l.segs.forEach((s) => {
      const last = counts[counts.length - 1];
      if (last && last[0] === s.key) last[1] += s.words.length;
      else counts.push([s.key, s.words.length]);
    });
  });
  if (counts.length < 2) return null;
  const total = counts.reduce((a, c) => a + c[1], 0);
  const cum: number[] = [];
  counts.reduce((a, c, i) => (cum[i] = a + c[1]), 0);
  const cuts: number[] = [];
  for (let b = 1; b < 4; b++) {
    const target = (total * b) / 4;
    let best = -1;
    let dist = Infinity;
    for (let i = 0; i < counts.length - 1; i++) {
      if (cuts.length && i <= cuts[cuts.length - 1]) continue;
      const dd = Math.abs(cum[i] - target);
      if (dd < dist) {
        dist = dd;
        best = i;
      }
    }
    if (best >= 0) cuts.push(best);
  }
  const m = new Map<string, number>();
  let g = 0;
  counts.forEach(([k], i) => {
    m.set(k, g);
    if (cuts.includes(i)) g++;
  });
  return m;
}

type Band = { top: number; left: number; width: number; height: number; g: number };

function MushafPage({
  page, sel, playing, hide, revealed, tikrar, onTap, onGroups,
}: {
  page: number; sel: string | null; playing: string | null; hide: boolean; revealed: Set<string>; tikrar: boolean;
  onTap: (a: PageAyah) => void; onGroups?: (p: number, g: Map<string, number> | null) => void;
}) {
  const { data, err, retry } = usePage(page);
  const box = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const natural = useRef<{ w: number; n: number }[] | null>(null);
  const [fs, setFs] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const [bands, setBands] = useState<Band[]>([]);
  const groups = useMemo(() => (data ? tikrarGroups(data) : null), [data]);
  const first = data?.ayahs[0];

  useEffect(() => {
    if (data) onGroups?.(page, groups);
  }, [data, groups, page, onGroups]);

  // 1) ukur lebar alami tiap baris pada ukuran BASE_FS
  useLayoutEffect(() => {
    natural.current = null;
    setFs(null);
    if (!data) return;
    let alive = true;
    loadFont().then(() => {
      if (!alive || !linesRef.current) return;
      const rows = Array.from(linesRef.current.querySelectorAll<HTMLElement>('[data-line]'));
      natural.current = rows.map((r) => {
        if (r.dataset.line !== 'text') return { w: 0, n: 0 };
        const kids = Array.from(r.children) as HTMLElement[];
        return { w: kids.reduce((a, k) => a + k.getBoundingClientRect().width, 0) / BASE_FS, n: kids.length };
      });
      fit();
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // 2) ukuran huruf mengikuti lebar layar
  const fit = useCallback(() => {
    const nat = natural.current;
    if (!nat || !box.current) return;
    const W = box.current.clientWidth;
    const gap = page <= 2 ? 0.28 : MIN_GAP;
    const widest = Math.max(...nat.map((x) => x.w + Math.max(0, x.n - 1) * gap), 1);
    // muat lebar layar; di laptop juga muat tinggi layar supaya satu halaman utuh terlihat
    const byHeight = Math.max(18, (window.innerHeight - 250) / (15 * LINE_H));
    // ukuran huruf seragam di semua halaman (seperti mushaf cetak); halaman yang barisnya lebih panjang sedikit diperkecil
    let size = Math.min(MAX_FS, byHeight, (W * 0.985) / Math.max(widest, REF_EM));
    if (page <= 2) size = Math.min(size, W / 17);
    setFs(size);
    setWidth(page <= 2 ? W : Math.min(W, Math.max(widest, REF_EM) * size));
  }, [page]);

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(box.current);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [fit]);

  // 3) blok warna Tikrar: ukur posisi kata lalu gambar pita di belakangnya
  useLayoutEffect(() => {
    if (!tikrar || !fs || !linesRef.current || !data) {
      setBands([]);
      return;
    }
    const root = linesRef.current.getBoundingClientRect();
    const out: Band[] = [];
    const rows = Array.from(linesRef.current.querySelectorAll<HTMLElement>('[data-line]'));
    rows.forEach((r, li) => {
      const rr = r.getBoundingClientRect();
      if (r.dataset.line !== 'text') return;
      const kids = Array.from(r.children) as HTMLElement[];
      let start = 0;
      for (let i = 1; i <= kids.length; i++) {
        const gi = (k: HTMLElement) => Number(k.dataset.g ?? (groups ? 0 : -1));
        if (i < kids.length && gi(kids[i]) === gi(kids[start])) continue;
        const a = kids[start].getBoundingClientRect();
        const b = kids[i - 1].getBoundingClientRect();
        // tepi kanan (awal baris RTL) & kiri; perluas ke tengah celah
        const right = start === 0 ? rr.right : (a.right + kids[start - 1].getBoundingClientRect().left) / 2;
        const left = i === kids.length ? rr.left : (b.left + kids[i].getBoundingClientRect().right) / 2;
        let g = gi(kids[start]);
        if (!groups) g = TIKRAR_BLOCKS.findIndex(([x, y]) => li + 1 >= x && li + 1 <= y);
        out.push({ top: rr.top - root.top + 1, height: rr.height - 2, left: left - root.left - 2, width: right - left + 4, g });
        start = i;
      }
    });
    setBands(out);
  }, [tikrar, fs, width, data, groups]);

  const measuring = fs === null;
  const size = fs ?? BASE_FS;
  const center = page <= 2;
  const nat = natural.current;
  const widest = nat ? Math.max(...nat.map((x) => x.w + Math.max(0, x.n - 1) * MIN_GAP)) : 0;

  return (
    <article aria-label={`Halaman ${page}`} className="mushaf-paper relative flex-1 min-w-0 max-w-[600px] mx-auto w-full rounded-[18px] p-2 md:p-3">
      <div className="mushaf-frame rounded-[12px] px-3 md:px-6 pt-2.5 pb-2 flex flex-col">
        <div dir="ltr" className="flex items-center justify-between text-[12px] md:text-[13px] font-extrabold text-teal mb-1 px-1">
          <span>Juz {data?.juz ?? '…'}</span>
          <span className="text-muted">{page}</span>
          <span className="truncate">{first ? `${first.surah}. ${first.surahLatin}` : ''}</span>
        </div>

        <div ref={box} className="w-full">
          {err && (
            <div className="flex flex-col items-center justify-center text-center gap-3 py-24">
              <p className="text-sm font-bold">Halaman belum bisa dimuat.</p>
              <p className="text-xs text-muted">Periksa internet. Halaman yang pernah dibuka tersimpan untuk offline.</p>
              <button className="btn-teal" onClick={retry}>
                Coba lagi
              </button>
            </div>
          )}
          {!data && !err && (
            <div className="flex flex-col gap-[18px] py-4" aria-hidden>
              {Array.from({ length: 15 }, (_, i) => (
                <div key={i} className="h-[16px] rounded-full bg-line/70 animate-pulse" />
              ))}
            </div>
          )}
          {data && (
            <div
              ref={linesRef}
              dir="rtl"
              lang="ar"
              className="mushaf-lines font-hafs text-ink"
              style={{ fontSize: size, width: measuring ? 'max-content' : width || '100%', visibility: measuring ? 'hidden' : 'visible', position: measuring ? 'absolute' : 'relative' }}
            >
              {bands.map((b, i) => (
                <div key={i} className={`tk-band tk-${b.g}`} style={{ top: b.top, left: b.left, width: b.width, height: b.height }} />
              ))}
              {data.lines.map((l, li) => {
                const h = { height: `${LINE_H}em` };
                if (l.type === 'header')
                  return (
                    <div key={li} data-line="header" className="mushaf-line" style={h}>
                      <div className="surah-head">
                        <span className="text-[0.92em] text-teal-deep dark:text-ink">سُورَةُ {surahArabic(l.surah)}</span>
                      </div>
                    </div>
                  );
                if (l.type === 'basmalah')
                  return (
                    <div key={li} data-line="basmalah" className="mushaf-line center" style={h}>
                      {basmalahWords().map((w, i) => (
                        <span key={i}>{w}</span>
                      ))}
                    </div>
                  );
                const lineNat = nat?.[li];
                const full = !center && (!lineNat || lineNat.w + (lineNat.n - 1) * MIN_GAP > Math.max(widest, REF_EM) * 0.45);
                return (
                  <div key={li} data-line="text" className={'mushaf-line ' + (measuring ? '' : full ? 'justify' : 'center')} style={h}>
                    {l.segs.flatMap((s, si) => {
                      const a = data.ayahs.find((x) => x.key === s.key)!;
                      const hidden = hide && !revealed.has(s.key);
                      const st = playing === s.key ? ' play' : sel === s.key ? ' sel' : '';
                      const g = groups?.get(s.key);
                      const tap = () => onTap(a);
                      const els = s.words.map((w, wi) => (
                        <span key={`${si}-${wi}`} data-g={g} className={'mw' + st + (hidden ? ' mushaf-hidden' : '')} onClick={tap}>
                          {w}
                        </span>
                      ));
                      if (s.end)
                        els.push(
                          <span
                            key={`${si}-e`}
                            data-g={g}
                            role="button"
                            tabIndex={0}
                            aria-label={`Ayat ${s.ayah} surat ${a.surahLatin}`}
                            className={'mw mw-end' + st}
                            onClick={tap}
                            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && tap()}
                          >
                            {ayahEnd(s.ayah)}
                          </span>,
                        );
                      return els;
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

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
            <MushafPage key={p} page={p} sel={selKey} playing={playing} hide={hide} revealed={revealed} tikrar={tikrar} onTap={onTap} onGroups={onGroups} />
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
      <p className="text-[11px] text-muted mt-3 leading-snug">Mushaf Madinah 15 baris (rasm Utsmani, Hafs). Teks & font: King Fahd Complex (KFGQPC), data quran-text (CC BY 4.0).</p>
    </Sheet>
  );
}

