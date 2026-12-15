import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { basmalahGlyph, fetchPage, loadBasmalahFont, loadPageFont, pageFont, surahArabic, TIKRAR_BLOCKS, type MushafPageData, type PageWord, type Seg } from '../lib/mushaf';

/** Gaya & aksi untuk satu kata (w) atau tanda akhir ayat (w = null). */
export interface WordDeco {
  cls?: string;
  onTap?: () => void;
  label?: string;
}
export type Decorate = (w: PageWord | null, seg: Seg, data: MushafPageData) => WordDeco;

export function usePage(n: number) {
  const [data, setData] = useState<MushafPageData | null>(null);
  const [err, setErr] = useState(false);
  const [k, setK] = useState(0);
  useEffect(() => {
    let alive = true;
    setData(null);
    setErr(false);
    Promise.all([fetchPage(n), loadPageFont(n), loadBasmalahFont()])
      .then(([d]) => alive && setData(d))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [n, k]);
  return { data, err, retry: () => setK((x) => x + 1) };
}

const LINE_H = 1.72; // tinggi baris (× ukuran huruf)
const MIN_GAP = 0.1; // jarak minimal antarkata (em)
const BASE_FS = 20;
const MAX_FS = 40;
const REF_EM = 17.2; // lebar baris penuh standar KFGQPC V1 (em) → ukuran huruf seragam di semua halaman

/** Bagi ayat di halaman jadi 4 blok (ala Tikrar), batas blok selalu di akhir ayat. */
export function tikrarGroups(d: MushafPageData): Map<string, number> | null {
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

/** Satu halaman mushaf 15 baris dengan font glyph KFGQPC V1. */
export default function MushafPage({
  page,
  decorate,
  tikrar = false,
  onGroups,
  footer,
  className = '',
}: {
  page: number;
  decorate: Decorate;
  tikrar?: boolean;
  onGroups?: (p: number, g: Map<string, number> | null) => void;
  footer?: ReactNode;
  className?: string;
}) {
  const { data, err, retry } = usePage(page);
  const box = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const [nat, setNat] = useState<{ w: number; n: number }[] | null>(null);
  const [fs, setFs] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const [bands, setBands] = useState<Band[]>([]);
  const groups = useMemo(() => (data ? tikrarGroups(data) : null), [data]);
  const first = data?.ayahs[0];
  const font = pageFont(page);

  useEffect(() => {
    if (data) onGroups?.(page, groups);
  }, [data, groups, page, onGroups]);

  // 1) ukur lebar alami tiap baris pada ukuran BASE_FS
  useLayoutEffect(() => {
    setNat(null);
    setFs(null);
    if (!data || !linesRef.current) return;
    const rows = Array.from(linesRef.current.querySelectorAll<HTMLElement>('[data-line]'));
    setNat(
      rows.map((r) => {
        if (r.dataset.line !== 'text') return { w: 0, n: 0 };
        const kids = Array.from(r.children) as HTMLElement[];
        return { w: kids.reduce((a, k) => a + k.getBoundingClientRect().width, 0) / BASE_FS, n: kids.length };
      }),
    );
  }, [data]);

  const widest = nat ? Math.max(1, ...nat.map((x) => x.w + Math.max(0, x.n - 1) * MIN_GAP)) : 0;

  // 2) ukuran huruf mengikuti lebar (dan tinggi) layar
  const fit = useCallback(() => {
    if (!nat || !box.current) return;
    const W = box.current.clientWidth;
    const ref = page <= 2 ? widest * 1.45 : Math.max(widest, REF_EM);
    const byHeight = Math.max(17, (window.innerHeight - 230) / (15 * LINE_H));
    const size = Math.min(MAX_FS, byHeight, (W * 0.99) / ref);
    setFs(size);
    setWidth(Math.min(W, Math.max(widest, page <= 2 ? widest : REF_EM) * size));
  }, [nat, widest, page]);

  useLayoutEffect(() => fit(), [fit]);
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

  // 3) blok warna Tikrar: pita di belakang kata
  useLayoutEffect(() => {
    if (!tikrar || !fs || !linesRef.current || !data) {
      setBands([]);
      return;
    }
    const root = linesRef.current.getBoundingClientRect();
    const out: Band[] = [];
    const rows = Array.from(linesRef.current.querySelectorAll<HTMLElement>('[data-line]'));
    rows.forEach((r, li) => {
      if (r.dataset.line !== 'text') return;
      const rr = r.getBoundingClientRect();
      const kids = Array.from(r.children) as HTMLElement[];
      const gi = (k: HTMLElement) => (groups ? Number(k.dataset.g ?? 0) : TIKRAR_BLOCKS.findIndex(([x, y]) => li + 1 >= x && li + 1 <= y));
      let start = 0;
      for (let i = 1; i <= kids.length; i++) {
        if (i < kids.length && gi(kids[i]) === gi(kids[start])) continue;
        const a = kids[start].getBoundingClientRect();
        const b = kids[i - 1].getBoundingClientRect();
        const right = start === 0 ? rr.right : (a.right + kids[start - 1].getBoundingClientRect().left) / 2;
        const left = i === kids.length ? rr.left : (b.left + kids[i].getBoundingClientRect().right) / 2;
        out.push({ top: rr.top - root.top + 1, height: rr.height - 2, left: left - root.left - 3, width: right - left + 6, g: gi(kids[start]) });
        start = i;
      }
    });
    setBands(out);
  }, [tikrar, fs, width, data, groups]);

  const measuring = fs === null;
  const size = fs ?? BASE_FS;
  const center = page <= 2;

  return (
    <article aria-label={`Halaman ${page}`} className={'mushaf-paper relative flex-1 min-w-0 max-w-[620px] mx-auto w-full rounded-[18px] p-2 md:p-3 ' + className}>
      <div className="mushaf-frame rounded-[12px] px-2.5 md:px-6 pt-2.5 pb-2 flex flex-col">
        <div dir="ltr" className="flex items-center justify-between text-[12px] md:text-[13px] font-extrabold text-teal mb-1 px-1">
          <span>Juz {data?.juz ?? '…'}</span>
          <span className="text-muted">{page}</span>
          <span className="truncate">{first ? `${first.surah}. ${first.surahLatin}` : ''}</span>
        </div>

        <div ref={box} className="w-full relative">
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
              className="mushaf-lines text-ink"
              style={{
                fontSize: size,
                width: measuring ? 'max-content' : width || '100%',
                visibility: measuring ? 'hidden' : 'visible',
                position: measuring ? 'absolute' : 'relative',
              }}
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
                        <span className="font-hafs text-[0.8em] text-teal-deep dark:text-ink">سُورَةُ {surahArabic(l.surah)}</span>
                      </div>
                    </div>
                  );
                if (l.type === 'basmalah')
                  return (
                    <div key={li} data-line="basmalah" className="mushaf-line center" style={h}>
                      <bdo dir="ltr" style={{ fontFamily: 'qpc1-bsml', fontSize: '1.05em' }}>
                        {basmalahGlyph()}
                      </bdo>
                    </div>
                  );
                const ln = nat?.[li];
                const full = !center && (!ln || ln.w + (ln.n - 1) * MIN_GAP > Math.max(widest, REF_EM) * 0.45);
                return (
                  <div key={li} data-line="text" className={'mushaf-line ' + (measuring ? '' : full ? 'justify' : 'center')} style={{ ...h, fontFamily: font }}>
                    {l.segs.flatMap((s, si) => {
                      const g = groups?.get(s.key);
                      const els = s.words.map((w) => {
                        const d = decorate(w, s, data);
                        return (
                          <span key={w.id} data-g={g} aria-label={d.label} className={'mw ' + (d.cls ?? '')} onClick={d.onTap}>
                            {w.g}
                          </span>
                        );
                      });
                      if (s.end) {
                        const d = decorate(null, s, data);
                        els.push(
                          <span
                            key={`${si}-e`}
                            data-g={g}
                            role={d.onTap ? 'button' : undefined}
                            tabIndex={d.onTap ? 0 : undefined}
                            aria-label={d.label ?? `Akhir ayat ${s.ayah}`}
                            className={'mw mw-end ' + (d.cls ?? '')}
                            onClick={d.onTap}
                            onKeyDown={(e) => d.onTap && (e.key === 'Enter' || e.key === ' ') && d.onTap()}
                          >
                            {s.end}
                          </span>,
                        );
                      }
                      return els;
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="text-center text-xs font-bold text-muted mt-1">{footer ?? page}</div>
      </div>
    </article>
  );
}
