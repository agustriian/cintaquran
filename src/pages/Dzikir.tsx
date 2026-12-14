import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader, Toggle } from '../components/ui';
import DATA from '../data/dzikir.json';
import { dayKey, setState, useStore } from '../lib/store';

interface Item {
  title: string;
  arabic: string;
  latin: string;
  translation: string;
  notes: string | null;
  fawaid: string | null;
  source: string | null;
}

const TABS = [
  { k: 'pagi', label: 'Pagi' },
  { k: 'petang', label: 'Petang' },
  { k: 'sholat', label: 'Setelah Sholat' },
  { k: 'harian', label: 'Doa Harian' },
  { k: 'pilihan', label: 'Doa Pilihan' },
] as const;
type TabK = (typeof TABS)[number]['k'];

const D = DATA as Record<TabK, Item[]>;

/** Jumlah bacaan dari catatan, mis. "Dibaca 3x" → 3. */
export function targetOf(notes: string | null): number {
  if (!notes) return 1;
  if (/atau 10x/.test(notes)) return 10;
  const m = notes.match(/(\d+)\s*x/i);
  return m ? Number(m[1]) : 1;
}

export default function Dzikir() {
  const [params, setParams] = useSearchParams();
  const hour = new Date().getHours();
  const tab = (params.get('t') as TabK) || (hour >= 15 || hour < 3 ? 'petang' : 'pagi');
  const [showLatin, setLatin] = useState(true);
  const [showArti, setArti] = useState(true);
  const [q, setQ] = useState('');
  const dk = dayKey();
  const doneList = useStore((s) => s.dzikir[dk]?.[tab]) ?? [];
  const [counts, setCounts] = useState<Record<string, number>>({});
  const items = D[tab];
  const counted = tab === 'pagi' || tab === 'petang' || tab === 'sholat';

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return items.map((it, i) => ({ it, i })).filter(({ it }) => !k || it.title.toLowerCase().includes(k) || it.translation.toLowerCase().includes(k));
  }, [items, q]);

  const markDone = (i: number) =>
    setState((s) => {
      const day = s.dzikir[dk] || {};
      const cur = day[tab] || [];
      if (cur.includes(i)) return s;
      return { ...s, dzikir: { ...s.dzikir, [dk]: { ...day, [tab]: [...cur, i] } } };
    });

  const tap = (i: number, target: number) => {
    const key = `${tab}-${i}`;
    const n = Math.min(target, (counts[key] ?? 0) + 1);
    setCounts((c) => ({ ...c, [key]: n }));
    try {
      navigator.vibrate?.(n === target ? [30, 60, 30] : 15);
    } catch {
      /* tidak didukung */
    }
    if (n >= target) markDone(i);
  };

  return (
    <Page>
      <PageHeader
        title="Dzikir & Doa"
        kicker="Sesuai sunnah, dengan rujukan hadits"
        back="/"
        right={
          <Link to="/tasbih" className="btn-ghost">
            <Icon name="tasbih" size={24} />
            Tasbih
          </Link>
        }
      />

      <div role="tablist" aria-label="Kategori" className="flex gap-2 overflow-x-auto scrollbar-none pb-1 -mx-4 px-4 md:mx-0 md:px-0">
        {TABS.map((t) => (
          <button key={t.k} role="tab" aria-selected={tab === t.k} onClick={() => setParams({ t: t.k }, { replace: true })} className={'chip shrink-0 min-h-[40px] px-4 ' + (tab === t.k ? 'bg-teal text-white border-teal' : 'bg-card border-line text-ink')}>
            {t.label}
          </button>
        ))}
      </div>

      {counted && (
        <div className="card p-4 mt-4 flex items-center gap-4">
          <Icon name={tab === 'petang' ? 'moon' : tab === 'pagi' ? 'star' : 'mosque'} size={40} />
          <div className="flex-1">
            <p className="font-display text-lg font-bold">
              {doneList.length} dari {items.length} selesai hari ini
            </p>
            <div className="h-2.5 rounded-full bg-line mt-1.5 overflow-hidden">
              <div className="h-full bg-teal rounded-full transition-all" style={{ width: `${(doneList.length / items.length) * 100}%` }} />
            </div>
            <p className="text-xs text-muted font-semibold mt-1.5">
              {tab === 'pagi' ? 'Waktunya: setelah Subuh sampai matahari meninggi.' : tab === 'petang' ? 'Waktunya: setelah Ashar sampai Maghrib.' : 'Dibaca setelah salam sholat fardhu.'} Ketuk tombol hitung tiap kali membaca.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-4 mb-3">
        <Toggle on={showLatin} onChange={setLatin} label="Latin" />
        <Toggle on={showArti} onChange={setArti} label="Arti" />
        {!counted && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari doa…" aria-label="Cari doa" className="flex-1 min-w-[160px] min-h-[38px] px-3 rounded-full border border-line bg-card text-sm font-semibold" />}
      </div>

      <div className="flex flex-col gap-3.5">
        {shown.map(({ it, i }) => {
          const target = targetOf(it.notes);
          const key = `${tab}-${i}`;
          const done = doneList.includes(i);
          const n = done ? target : counts[key] ?? 0;
          return (
            <article key={key} className={'rounded-3xl border p-4 ' + (done ? 'bg-teal-soft/60 border-teal/30' : 'bg-card border-line shadow-card')}>
              <div className="flex items-start justify-between gap-3 mb-2">
                <h2 className="font-display text-base font-bold leading-snug">{it.title}</h2>
                {it.notes && <span className="shrink-0 px-2.5 py-1 rounded-full bg-sun-soft text-[11px] font-extrabold">{it.notes.length > 22 ? `${target}×` : it.notes.replace('Dibaca ', '')}</span>}
              </div>
              <p lang="ar" dir="rtl" className="font-arabic text-[26px] md:text-[28px] leading-[2.1] text-right">
                {it.arabic}
              </p>
              {showLatin && <p className="text-[13px] font-bold italic text-teal mt-2">{it.latin}</p>}
              {showArti && <p className="text-sm font-semibold leading-relaxed text-ink/80 mt-1.5">{it.translation}</p>}
              {(it.fawaid || it.source) && (
                <details className="mt-2.5 text-xs text-muted">
                  <summary className="font-extrabold cursor-pointer min-h-[32px] flex items-center">Keutamaan & sumber</summary>
                  {it.notes && it.notes.length > 22 && <p className="mt-1 font-semibold">{it.notes}</p>}
                  {it.fawaid && <p className="mt-1 leading-relaxed">{it.fawaid}</p>}
                  {it.source && <p className="mt-1 font-bold">{it.source}</p>}
                </details>
              )}
              {counted && (
                <div className="flex items-center gap-3 mt-3">
                  <button onClick={() => tap(i, target)} disabled={done} className={'btn flex-1 min-h-[48px] ' + (done ? 'bg-teal text-white' : 'bg-coral text-white')}>
                    {done ? 'Selesai ✓' : target > 1 ? `Hitung (${n}/${target})` : 'Tandai sudah dibaca'}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <p className="text-[11px] text-muted mt-6 text-center">Sumber teks: dataset terbuka Dua & Dhikr (fitrahive, lisensi MIT) dengan rujukan hadits shahih.</p>
    </Page>
  );
}
