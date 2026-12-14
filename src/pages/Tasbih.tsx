import { useState } from 'react';
import { Page, PageHeader } from '../components/ui';
import { setState, useStore } from '../lib/store';

const LAFAZ = [
  { ar: 'سُبْحَانَ اللّٰهِ', lat: 'Subḥānallāh', arti: 'Maha Suci Allah' },
  { ar: 'اَلْحَمْدُ لِلّٰهِ', lat: 'Al-ḥamdu lillāh', arti: 'Segala puji bagi Allah' },
  { ar: 'اَللّٰهُ أَكْبَرُ', lat: 'Allāhu akbar', arti: 'Allah Maha Besar' },
  { ar: 'لَا إِلٰهَ إِلَّا اللّٰهُ', lat: 'Lā ilāha illallāh', arti: 'Tiada Tuhan selain Allah' },
  { ar: 'أَسْتَغْفِرُ اللّٰهَ', lat: 'Astagfirullāh', arti: 'Aku memohon ampun kepada Allah' },
];
const TARGETS = [33, 99, 100, 1000];

export default function Tasbih() {
  const total = useStore((s) => s.tasbihTotal);
  const [li, setLi] = useState(0);
  const [target, setTarget] = useState(33);
  const [n, setN] = useState(0);
  const l = LAFAZ[li];
  const full = n >= target;

  const tap = () => {
    const v = n + 1;
    setN(v);
    setState((s) => ({ ...s, tasbihTotal: s.tasbihTotal + 1 }));
    try {
      navigator.vibrate?.(v === target ? [40, 80, 40] : v % 33 === 0 ? 30 : 10);
    } catch {
      /* tidak didukung */
    }
  };

  return (
    <Page>
      <PageHeader title="Tasbih Digital" kicker={`Total semua: ${total.toLocaleString('id-ID')}`} back="/dzikir" />
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1 -mx-4 px-4 md:mx-0 md:px-0">
        {LAFAZ.map((x, i) => (
          <button key={x.lat} aria-pressed={li === i} onClick={() => { setLi(i); setN(0); }} className={'chip shrink-0 min-h-[40px] px-4 ' + (li === i ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
            {x.lat}
          </button>
        ))}
      </div>

      <section className="card mt-4 p-6 flex flex-col items-center text-center">
        <p lang="ar" dir="rtl" className="font-arabic text-[40px] leading-[1.8]">
          {l.ar}
        </p>
        <p className="text-sm font-bold text-teal">{l.lat}</p>
        <p className="text-xs font-semibold text-muted">{l.arti}</p>

        <button
          onClick={tap}
          aria-label={`Hitung. Sekarang ${n} dari ${target}`}
          className={'mt-6 w-60 h-60 md:w-72 md:h-72 rounded-full flex flex-col items-center justify-center select-none transition active:scale-95 ' + (full ? 'bg-teal text-white' : 'bg-coral text-white shadow-coral')}
        >
          <span className="font-display text-7xl font-bold leading-none">{n}</span>
          <span className="text-sm font-bold opacity-80 mt-2">{full ? 'Target tercapai' : `dari ${target}`}</span>
        </button>
        <p className="text-xs text-muted mt-3">Ketuk lingkaran untuk menghitung. HP bergetar tiap 33 hitungan.</p>

        <div className="flex flex-wrap gap-2 justify-center mt-5">
          {TARGETS.map((t) => (
            <button key={t} aria-pressed={target === t} onClick={() => setTarget(t)} className={'chip min-h-[38px] ' + (target === t ? 'bg-teal-soft border-teal text-teal' : 'bg-card border-line')}>
              {t}×
            </button>
          ))}
          <button className="chip min-h-[38px] bg-card border-line" onClick={() => setN(0)}>
            Ulang dari 0
          </button>
        </div>
      </section>
    </Page>
  );
}
