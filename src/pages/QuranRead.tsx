import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { BackButton, ErrorBox, Sheet, Skeleton, Toggle } from '../components/ui';
import { useSurah } from '../lib/hooks';
import { QORI, ayahAudio, fetchTafsir, juzOf, qoriName } from '../lib/quran';
import { shareAyatCard } from '../lib/sharecard';
import { setProfile, setState, useStore } from '../lib/store';
import { NumBadge, SurahListPanel } from './QuranList';

const RATES = [0.75, 1, 1.25];
const REPEATS = [1, 3, 5, 10];

export default function QuranRead() {
  const { surah: sp } = useParams();
  const surah = Number(sp);
  const [params] = useSearchParams();
  const { data, error, retry } = useSurah(surah);
  const profile = useStore((s) => s.profile);
  const bookmarks = useStore((s) => s.bookmarks);

  const audio = useRef<HTMLAudioElement>(null);
  const [cur, setCur] = useState<number | null>(null); // index ayat yang diputar
  const [playing, setPlaying] = useState(false);
  const [repeatN, setRepeatN] = useState(1);
  const repeatLeft = useRef(1);
  const [rate, setRate] = useState(1);
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [loop, setLoop] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [tafsir, setTafsir] = useState<{ ayah: number; text: string | null; err?: boolean } | null>(null);
  const topVisible = useRef(1);

  // gulir ke ayat tertentu (?ayat=)
  useEffect(() => {
    if (!data) return;
    const a = Number(params.get('ayat'));
    if (a > 1) setTimeout(() => document.getElementById(`ayat-${a}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    else window.scrollTo({ top: 0 });
  }, [data, params]);

  // simpan "terakhir dibaca" dari ayat yang terlihat
  useEffect(() => {
    if (!data) return;
    const io = new IntersectionObserver(
      (es) => {
        const vis = es.filter((e) => e.isIntersecting).map((e) => Number((e.target as HTMLElement).dataset.ayat));
        if (vis.length) topVisible.current = Math.min(...vis);
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );
    document.querySelectorAll('[data-ayat]').forEach((el) => io.observe(el));
    const save = () => setState((s) => ({ ...s, lastRead: { surah: data.nomor, ayah: topVisible.current, name: data.namaLatin } }));
    const t = setInterval(save, 8000);
    return () => {
      io.disconnect();
      clearInterval(t);
      save();
    };
  }, [data]);

  // berhenti saat pindah surat
  useEffect(() => {
    audio.current?.pause();
    setCur(null);
    setPlaying(false);
    setRange(null);
  }, [surah]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate, cur]);

  const playAt = (i: number) => {
    if (!data || !audio.current) return;
    repeatLeft.current = repeatN;
    setCur(i);
    audio.current.src = ayahAudio(data.nomor, data.ayat[i], profile.qori);
    audio.current.playbackRate = rate;
    audio.current.play().catch(() => setPlaying(false));
    document.getElementById(`ayat-${data.ayat[i].nomorAyat}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const onEnded = () => {
    if (!data || cur === null) return;
    if (repeatLeft.current > 1) {
      repeatLeft.current -= 1;
      audio.current!.currentTime = 0;
      audio.current!.play();
      return;
    }
    const lastIdx = range ? range.to - 1 : data.ayat.length - 1;
    if (cur < lastIdx) playAt(cur + 1);
    else if (loop) playAt(range ? range.from - 1 : 0);
    else {
      setPlaying(false);
      setCur(null);
    }
  };

  const toggle = (i: number) => {
    if (cur === i && audio.current) {
      if (playing) audio.current.pause();
      else audio.current.play();
    } else playAt(i);
  };

  const openTafsir = (n: number) => {
    setTafsir({ ayah: n, text: null });
    fetchTafsir(surah)
      .then((m) => setTafsir({ ayah: n, text: m[n] ?? 'Tafsir untuk ayat ini belum tersedia.' }))
      .catch(() => setTafsir({ ayah: n, text: null, err: true }));
  };

  const isMarked = (a: number) => bookmarks.some((b) => b.surah === surah && b.ayah === a);
  const mark = (a: number) =>
    setState((s) => ({
      ...s,
      bookmarks: isMarked(a) ? s.bookmarks.filter((b) => !(b.surah === surah && b.ayah === a)) : [{ surah, ayah: a, name: data!.namaLatin }, ...s.bookmarks],
    }));

  return (
    <div className="lg:flex">
      <aside className="hidden lg:block w-[340px] shrink-0 border-r border-line px-4 py-5 h-screen sticky top-0 overflow-y-auto">
        <SurahListPanel activeSurah={surah} />
      </aside>

      <div className="flex-1 min-w-0 px-4 md:px-8 pb-40">
        <div className="max-w-3xl mx-auto">
          <header className="flex items-center gap-3 pt-5 pb-3 sticky top-0 z-20 bg-bg/95 backdrop-blur">
            <BackButton to="/quran" />
            <div className="flex-1 min-w-0">
              <h1 className="font-display text-xl md:text-2xl font-bold truncate">{data?.namaLatin ?? 'Memuat…'}</h1>
              {data && <p className="text-xs font-bold text-muted">Juz {juzOf(surah, Number(params.get('ayat')) || 1)} · {data.jumlahAyat} ayat</p>}
            </div>
            <Link to={`/mushaf/surah/${surah}?ayat=${topVisible.current}`} onClick={() => setProfile({ readMode: 'mushaf' })} className="h-11 px-3 rounded-2xl bg-card border border-line shadow-card flex items-center text-xs font-extrabold">
              Mushaf
            </Link>
            <button aria-label="Pengaturan bacaan" onClick={() => setSheet(true)} className="w-11 h-11 rounded-2xl bg-card border border-line shadow-card flex items-center justify-center">
              <Icon name="eye" size={26} />
            </button>
          </header>

          {error && <ErrorBox msg={error} onRetry={retry} />}
          {!data && !error && (
            <div className="flex flex-col gap-3 mt-2">
              <Skeleton className="h-44" />
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
            </div>
          )}

          {data && (
            <>
              <section className="relative mt-2 bg-teal-deep text-white rounded-[28px] px-5 pt-6 pb-5 text-center overflow-hidden">
                <span className="inline-block px-7 py-1 rounded-full bg-card">
                  <span lang="ar" dir="rtl" className="font-arabic text-[28px] text-teal">
                    {data.nama}
                  </span>
                </span>
                <p className="font-display text-xl font-bold mt-2.5">
                  {data.namaLatin} · {data.arti}
                </p>
                <p className="text-[13px] font-bold text-white/70 mt-0.5 mb-3.5">
                  {data.tempatTurun} · {data.jumlahAyat} ayat · Surat ke-{data.nomor}
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  <button className="btn bg-coral text-white" onClick={() => (cur !== null ? toggle(cur) : playAt(range ? range.from - 1 : 0))}>
                    <Icon name={playing ? 'pause' : 'play'} size={22} />
                    {playing ? 'Jeda' : 'Putar surat'}
                  </button>
                  <Link to={`/hafal/${data.nomor}`} className="btn bg-white text-teal-deep">
                    <Icon name="layers" size={22} />
                    Hafalkan
                  </Link>
                  <Link to={`/setor/${data.nomor}`} className="btn bg-white/10 border border-white/25 text-white">
                    <Icon name="mic" size={22} />
                    Setor
                  </Link>
                  <Link to={`/dengar?surah=${data.nomor}&from=1&to=${Math.min(5, data.jumlahAyat)}`} className="btn bg-white/10 border border-white/25 text-white">
                    <Icon name="repeat" size={22} />
                    Ulang
                  </Link>
                </div>
              </section>

              <button onClick={() => setSheet(true)} className="w-full mt-4 min-h-[52px] px-4 rounded-2xl bg-card border border-line flex items-center gap-3 text-left">
                <Icon name="mic" size={26} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[11px] font-bold text-muted">Qori / syekh murottal</span>
                  <span className="block text-sm font-extrabold truncate">{qoriName(profile.qori)}</span>
                </span>
                <span className="text-xs font-extrabold text-teal">Ganti ▾</span>
              </button>
              <div className="flex flex-wrap gap-2 my-4">
                <Toggle on={profile.showTrans} onChange={(v) => setProfile({ showTrans: v })} label="Terjemahan" />
                <Toggle on={profile.showLatin} onChange={(v) => setProfile({ showLatin: v })} label="Latin" />
                <Toggle on={loop} onChange={setLoop} label="Ulang terus" />
              </div>

              {data.nomor !== 1 && data.nomor !== 9 && (
                <p lang="ar" dir="rtl" className="font-arabic text-center text-[28px] leading-loose mb-3">
                  بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
                </p>
              )}

              <div className="flex flex-col gap-3.5">
                {data.ayat.map((a, i) => {
                  const on = cur === i;
                  return (
                    <article key={a.nomorAyat} id={`ayat-${a.nomorAyat}`} data-ayat={a.nomorAyat} className={'scroll-mt-24 rounded-3xl border p-4 transition ' + (on ? 'bg-coral-soft border-coral/40' : 'bg-card border-line shadow-card')}>
                      <div className="flex items-center justify-between mb-1.5">
                        <NumBadge n={a.nomorAyat} />
                        <div className="flex gap-1.5">
                          {on && playing && repeatN > 1 && <span className="self-center text-xs font-extrabold text-coral-ink mr-1">ulang {repeatN - repeatLeft.current + 1}/{repeatN}</span>}
                          <button aria-label={`${on && playing ? 'Jeda' : 'Putar'} ayat ${a.nomorAyat}`} onClick={() => toggle(i)} className="w-10 h-10 rounded-xl bg-bg flex items-center justify-center">
                            <Icon name={on && playing ? 'pause' : 'play'} size={26} />
                          </button>
                          <button aria-label={`${isMarked(a.nomorAyat) ? 'Hapus tanda' : 'Tandai'} ayat ${a.nomorAyat}`} aria-pressed={isMarked(a.nomorAyat)} onClick={() => mark(a.nomorAyat)} className={'w-10 h-10 rounded-xl flex items-center justify-center ' + (isMarked(a.nomorAyat) ? 'bg-sun-soft' : 'bg-bg')}>
                            <Icon name="bookmark" size={22} />
                          </button>
                        </div>
                      </div>
                      <p lang="ar" dir="rtl" className="font-arabic text-right leading-[2.1] mb-2" style={{ fontSize: profile.arabicSize }}>
                        {a.teksArab}
                      </p>
                      {profile.showLatin && <p className="text-[13px] font-bold italic text-teal mb-1.5">{a.teksLatin}</p>}
                      {profile.showTrans && <p className="text-sm font-semibold leading-relaxed text-ink/80">{a.teksIndonesia}</p>}
                      <div className="flex flex-wrap gap-2 mt-3">
                        <button className="chip bg-bg border-line text-ink" onClick={() => openTafsir(a.nomorAyat)}>
                          Tafsir
                        </button>
                        <button className="chip bg-bg border-line text-ink" onClick={() => shareAyatCard({ arab: a.teksArab, arti: a.teksIndonesia, ref: `QS. ${data.namaLatin}: ${a.nomorAyat}` })}>
                          Bagikan kartu
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex justify-between gap-2 mt-6">
                {data.nomor > 1 ? (
                  <Link className="btn-ghost" to={`/quran/${data.nomor - 1}`}>
                    ← Surat sebelumnya
                  </Link>
                ) : (
                  <span />
                )}
                {data.nomor < 114 && (
                  <Link className="btn-teal" to={`/quran/${data.nomor + 1}`}>
                    Surat berikutnya →
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <audio ref={audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onEnded} preload="none" />

      {data && cur !== null && (
        <section aria-label="Pemutar murottal" className="fixed z-40 bottom-3 left-3 right-3 md:left-[calc(15rem+1rem)] lg:left-[calc(16rem+340px+1rem)] md:right-6">
          <div className="max-w-3xl mx-auto bg-teal-deep text-white rounded-[26px] p-3.5 shadow-card">
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold truncate">
                  {data.namaLatin} · Ayat {data.ayat[cur].nomorAyat}
                </p>
                <p className="text-xs text-white/70 truncate">{qoriName(profile.qori)}</p>
              </div>
              <button aria-label={playing ? 'Jeda' : 'Putar'} onClick={() => toggle(cur)} className="w-12 h-12 flex items-center justify-center">
                <Icon name={playing ? 'pause' : 'play'} size={48} />
              </button>
              <button
                aria-label="Tutup pemutar"
                onClick={() => {
                  audio.current?.pause();
                  setCur(null);
                }}
                className="w-10 h-10 rounded-xl bg-white/10 text-white text-lg font-bold"
              >
                ×
              </button>
            </div>
            <div className="flex gap-1.5 mt-2.5">
              <button className="flex-1 min-h-[38px] rounded-xl bg-white/10 border border-white/20 text-xs font-extrabold" onClick={() => setRepeatN(REPEATS[(REPEATS.indexOf(repeatN) + 1) % REPEATS.length])}>
                Ulang ×{repeatN}
              </button>
              <button className="flex-1 min-h-[38px] rounded-xl bg-white/10 border border-white/20 text-xs font-extrabold" onClick={() => setSheet(true)}>
                {range ? `Ayat ${range.from}–${range.to}` : 'Semua ayat'}
              </button>
              <button className="flex-1 min-h-[38px] rounded-xl bg-white/10 border border-white/20 text-xs font-extrabold" onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}>
                {rate}×
              </button>
            </div>
          </div>
        </section>
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Pengaturan bacaan">
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-sm font-extrabold mb-2">Qori</p>
            <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
              {QORI.map((q) => (
                <button key={q.id} onClick={() => { setProfile({ qori: q.id }); if (cur !== null) setTimeout(() => playAt(cur), 50); }} className={'text-left min-h-[44px] px-3 py-1.5 rounded-xl border text-sm font-bold ' + (profile.qori === q.id ? 'bg-teal-soft border-teal' : 'border-line')}>
                  {q.name}
                  {q.note && <span className="block text-[11px] font-semibold text-muted">{q.note}</span>}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-extrabold mb-2">Ukuran huruf Arab</p>
            <div className="flex items-center gap-3">
              <button className="btn-ghost w-12" aria-label="Perkecil huruf" onClick={() => setProfile({ arabicSize: Math.max(22, profile.arabicSize - 2) })}>
                A−
              </button>
              <span className="font-display font-bold w-10 text-center">{profile.arabicSize}</span>
              <button className="btn-ghost w-12" aria-label="Perbesar huruf" onClick={() => setProfile({ arabicSize: Math.min(48, profile.arabicSize + 2) })}>
                A+
              </button>
            </div>
          </div>
          {data && (
            <div>
              <p className="text-sm font-extrabold mb-2">Putar rentang ayat (untuk menghafal)</p>
              <RangePicker max={data.jumlahAyat} value={range} onChange={setRange} />
            </div>
          )}
          <button className="btn-teal" onClick={() => setSheet(false)}>
            Selesai
          </button>
        </div>
      </Sheet>
      <Sheet open={tafsir !== null} onClose={() => setTafsir(null)} title={tafsir ? `Tafsir ${data?.namaLatin ?? ''} ayat ${tafsir.ayah}` : 'Tafsir'}>
        {tafsir?.err && <p className="text-sm text-danger font-semibold">Gagal memuat tafsir. Periksa koneksi internet lalu coba lagi.</p>}
        {tafsir && !tafsir.err && !tafsir.text && <p className="text-sm text-muted">Memuat tafsir…</p>}
        {tafsir?.text && (
          <>
            <p className="text-sm leading-relaxed whitespace-pre-line">{tafsir.text}</p>
            <p className="text-[11px] text-muted mt-4">Sumber: Tafsir Kementerian Agama RI melalui equran.id</p>
          </>
        )}
      </Sheet>
    </div>
  );
}

function RangePicker({ max, value, onChange }: { max: number; value: { from: number; to: number } | null; onChange: (v: { from: number; to: number } | null) => void }) {
  const [from, setFrom] = useState(value?.from ?? 1);
  const [to, setTo] = useState(value?.to ?? Math.min(max, 5));
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs font-bold text-muted">
        Dari
        <input type="number" min={1} max={max} value={from} onChange={(e) => setFrom(Math.max(1, Math.min(max, Number(e.target.value))))} className="block w-20 min-h-[44px] mt-1 px-3 rounded-xl border border-line bg-bg text-ink text-sm font-bold" />
      </label>
      <label className="text-xs font-bold text-muted">
        Sampai
        <input type="number" min={1} max={max} value={to} onChange={(e) => setTo(Math.max(1, Math.min(max, Number(e.target.value))))} className="block w-20 min-h-[44px] mt-1 px-3 rounded-xl border border-line bg-bg text-ink text-sm font-bold" />
      </label>
      <button className="btn-teal" onClick={() => onChange({ from: Math.min(from, to), to: Math.max(from, to) })}>
        Pakai
      </button>
      {value && (
        <button className="btn-ghost" onClick={() => onChange(null)}>
          Semua ayat
        </button>
      )}
    </div>
  );
}
