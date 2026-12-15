import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { QoriSelect } from '../components/Recite';
import { ErrorBox, Page, PageHeader, Skeleton } from '../components/ui';
import { useSurah, useSurahList } from '../lib/hooks';
import { ayahAudio } from '../lib/quran';
import { sfx } from '../lib/feedback';
import { setProfile, useStore } from '../lib/store';
import { AyahField } from './Setor';

const REP_AYAT = [1, 3, 5, 10, 20];
const REP_RANGE = [1, 2, 3, 5, 0]; // 0 = terus
const SPEED = [0.75, 1, 1.25];
const JEDA = [0, 2, 5, -1]; // -1 = sepanjang ayat (waktu untuk menirukan)

/** Dengar & ulang: murottal diputar berulang untuk menghafal (ulang per ayat, ulang rentang, kecepatan, jeda). */
export default function Dengar() {
  const [params] = useSearchParams();
  const { data: list } = useSurahList();
  const qori = useStore((s) => s.profile.qori);
  const [surah, setSurah] = useState(Number(params.get('surah')) || 78);
  const { data, error, retry } = useSurah(surah);
  const max = data?.jumlahAyat ?? 1;
  const [from, setFrom] = useState(Number(params.get('from')) || 1);
  const [to, setTo] = useState(Number(params.get('to')) || 5);
  const [repA, setRepA] = useState(3);
  const [repR, setRepR] = useState(3);
  const [speed, setSpeed] = useState(1);
  const [jeda, setJeda] = useState(0);
  const [hideText, setHideText] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState({ ayah: 0, a: 1, r: 1 }); // ayat sekarang, ulang ke-, putaran ke-
  const audio = useRef<HTMLAudioElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastDur = useRef(3);
  const cur = useRef(pos);
  cur.current = pos;

  useEffect(() => {
    if (!data) return;
    setFrom((f) => Math.min(f, data.jumlahAyat));
    setTo((t) => Math.min(Math.max(t, 1), data.jumlahAyat));
  }, [data]);

  const a1 = Math.min(from, to), a2 = Math.max(from, to);
  const ayat = useMemo(() => data?.ayat.filter((x) => x.nomorAyat >= a1 && x.nomorAyat <= a2) ?? [], [data, a1, a2]);

  const playAyah = (n: number) => {
    const a = data?.ayat.find((x) => x.nomorAyat === n);
    if (!a || !audio.current) return;
    audio.current.src = ayahAudio(surah, a, qori);
    audio.current.playbackRate = speed;
    audio.current.play().catch(() => setPlaying(false));
    document.getElementById(`dg-${n}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const start = () => {
    sfx.tap();
    const p = { ayah: a1, a: 1, r: 1 };
    setPos(p);
    setPlaying(true);
    playAyah(a1);
  };
  const stop = () => {
    clearTimeout(timer.current);
    audio.current?.pause();
    setPlaying(false);
  };

  const onEnded = () => {
    if (!audio.current) return;
    lastDur.current = audio.current.duration || lastDur.current;
    const p = cur.current;
    let nx: typeof p | null;
    if (p.a < repA) nx = { ...p, a: p.a + 1 };
    else if (p.ayah < a2) nx = { ayah: p.ayah + 1, a: 1, r: p.r };
    else if (repR === 0 || p.r < repR) nx = { ayah: a1, a: 1, r: p.r + 1 };
    else nx = null;
    if (!nx) {
      setPlaying(false);
      sfx.selesai();
      return;
    }
    const wait = jeda === -1 ? (lastDur.current / speed) * 1000 : jeda * 1000;
    setPos(nx);
    const go = nx;
    timer.current = setTimeout(() => playAyah(go.ayah), wait);
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);

  const Opt = <T extends number>({ label, vals, v, set, fmt }: { label: string; vals: T[]; v: T; set: (x: T) => void; fmt: (x: T) => string }) => (
    <div>
      <p className="text-xs font-extrabold text-muted mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {vals.map((x) => (
          <button key={x} aria-pressed={v === x} onClick={() => { sfx.tap(); set(x); }} className={'chip ' + (v === x ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
            {fmt(x)}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Page>
      <PageHeader title="Dengar & Ulang" kicker="Murottal berulang untuk menghafal" back="/" />
      <audio ref={audio} onEnded={onEnded} onPause={() => {}} preload="none" />
      <div className="grid md:grid-cols-[1fr_1.2fr] gap-5">
        <section className="card p-5 flex flex-col gap-4 h-fit md:sticky md:top-5">
          <label className="text-xs font-extrabold text-muted">
            Surat
            <select value={surah} onChange={(e) => { stop(); setSurah(Number(e.target.value)); setFrom(1); setTo(5); }} className="block w-full mt-1 min-h-[46px] px-3 rounded-xl border border-line bg-bg text-ink text-base font-bold">
              {(list ?? []).map((s) => (
                <option key={s.nomor} value={s.nomor}>
                  {s.nomor}. {s.namaLatin} ({s.jumlahAyat} ayat)
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2.5">
            <AyahField label="Dari ayat" value={from} max={max} onChange={setFrom} />
            <AyahField label="Sampai ayat" value={to} max={max} onChange={setTo} />
          </div>
          <Opt label="Ulang tiap ayat" vals={REP_AYAT} v={repA} set={setRepA} fmt={(x) => `${x}×`} />
          <Opt label="Ulang seluruh rentang" vals={REP_RANGE} v={repR} set={setRepR} fmt={(x) => (x === 0 ? 'Terus' : `${x}×`)} />
          <Opt label="Kecepatan" vals={SPEED} v={speed} set={setSpeed} fmt={(x) => `${x}×`} />
          <Opt label="Jeda antar bacaan (untuk menirukan)" vals={JEDA} v={jeda} set={setJeda} fmt={(x) => (x === -1 ? 'Sepanjang ayat' : x === 0 ? 'Tanpa jeda' : `${x} dtk`)} />
          <QoriSelect value={qori} onChange={(v) => setProfile({ qori: v })} />
          <button className={(playing ? 'btn-teal' : 'btn-coral') + ' min-h-[54px] text-base'} onClick={playing ? stop : start} disabled={!data}>
            <Icon name={playing ? 'pause' : 'play'} size={24} />
            {playing ? 'Berhenti' : 'Mulai putar'}
          </button>
          {playing && (
            <p className="text-center text-sm font-extrabold text-teal" aria-live="polite">
              Ayat {pos.ayah} · ulang {pos.a}/{repA} · putaran {pos.r}
              {repR ? `/${repR}` : ''}
            </p>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-extrabold">{data ? `${data.namaLatin} · ayat ${a1}–${a2}` : ''}</p>
            <button className="chip bg-card border-line" aria-pressed={hideText} onClick={() => setHideText(!hideText)}>
              <Icon name="eye" size={18} />
              {hideText ? 'Tampilkan teks' : 'Tutup teks'}
            </button>
          </div>
          {error && <ErrorBox msg={error} onRetry={retry} />}
          {!data && !error && <Skeleton className="h-64" />}
          <div className="flex flex-col gap-2">
            {ayat.map((a) => {
              const on = playing && pos.ayah === a.nomorAyat;
              return (
                <button id={`dg-${a.nomorAyat}`} key={a.nomorAyat} onClick={() => { if (!playing) playAyah(a.nomorAyat); }} className={'card p-4 text-right transition ' + (on ? 'ring-2 ring-coral bg-coral-soft/40' : '')}>
                  <p lang="ar" dir="rtl" className={'font-quran text-[26px] leading-[2.2] ' + (hideText && !on ? 'mushaf-hidden' : '')}>
                    {a.teksArab} <span className="text-teal text-xl">﴿{a.nomorAyat.toLocaleString('ar-EG')}﴾</span>
                  </p>
                  {!hideText && <p className="text-left text-sm text-muted font-semibold mt-1">{a.teksIndonesia}</p>}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </Page>
  );
}
