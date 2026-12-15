import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { LogoMark } from '../components/Layout';
import { Page } from '../components/ui';
import { dayKey, daysSince, needReview, streakOf, useProfiles, useStore, setState } from '../lib/store';
import { AVA, initial, ProfileSheet } from '../components/ProfileSwitch';
import { fmtTime, hijriToday, nextPrayer } from '../lib/prayer';
import { useNow, useSurahList } from '../lib/hooks';
import { fetchSurah } from '../lib/quran';
import { shareAyatCard } from '../lib/sharecard';
import { waLink } from '../lib/support';
import { ramadhanInfo } from './Ramadhan';
import { LocationSheet } from './Sholat';
import { requestDeviceLocation } from '../lib/location';

const DAILY_REFS: [number, number][] = [
  [94, 6], [13, 28], [3, 139], [29, 69], [94, 5], [65, 3], [39, 53], [2, 286], [20, 114], [2, 152], [93, 5], [8, 46],
];

function useAyatHariIni() {
  const [d, setD] = useState<{ ar: string; id: string; ref: string; surah: number } | null>(null);
  useEffect(() => {
    const start = new Date(new Date().getFullYear(), 0, 0).getTime();
    const doy = Math.floor((Date.now() - start) / 86400000);
    const [s, a] = DAILY_REFS[doy % DAILY_REFS.length];
    fetchSurah(s)
      .then((x) => {
        const ay = x.ayat.find((y) => y.nomorAyat === a);
        if (ay) setD({ ar: ay.teksArab, id: ay.teksIndonesia, ref: `QS. ${x.namaLatin}: ${a}`, surah: s });
      })
      .catch(() => {});
  }, []);
  return d;
}

function ContCard({ to, icon, tint, kicker, title, sub, pct }: { to: string; icon: string; tint: string; kicker: string; title: string; sub: string; pct: number }) {
  return (
    <Link to={to} className="card shrink-0 w-[220px] md:w-auto p-3.5 flex flex-col gap-2.5 snap-start">
      <span className="flex items-center gap-2.5">
        <span className={'w-10 h-10 rounded-xl flex items-center justify-center ' + tint}>
          <Icon name={icon} size={28} />
        </span>
        <span className="kicker text-muted">{kicker}</span>
      </span>
      <span>
        <span className="block font-display text-lg font-bold truncate">{title}</span>
        <span className="block text-xs font-semibold text-muted truncate">{sub}</span>
      </span>
      <span className="block h-1.5 rounded-full bg-bg">
        <span className="block h-full rounded-full bg-coral" style={{ width: `${Math.max(4, Math.min(100, pct))}%` }} />
      </span>
    </Link>
  );
}

function Tile({ to, icon, tint, label, sub }: { to: string; icon: string; tint: string; label: string; sub: string }) {
  return (
    <Link to={to} className="card rounded-[20px] p-3 flex items-center gap-2.5 hover:-translate-y-0.5 transition">
      <span className={'w-11 h-11 shrink-0 rounded-[14px] flex items-center justify-center ' + tint}>
        <Icon name={icon} size={30} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold leading-tight">{label}</span>
        <span className="block text-xs font-semibold text-muted truncate">{sub}</span>
      </span>
    </Link>
  );
}

export default function Home() {
  const s = useStore((x) => x);
  const now = useNow(30000);
  const { data: surahs } = useSurahList();
  const ayat = useAyatHariIni();
  const p = s.profile;
  const np = nextPrayer(p.lat, p.lng, now);
  const mins = Math.max(0, Math.round((np.time.getTime() - now.getTime()) / 60000));
  const left = mins >= 60 ? `${Math.floor(mins / 60)} jam ${mins % 60} menit` : `${mins} menit`;
  const prev = [...np.today].reverse().find((x) => x.time <= now);
  const dk = dayKey(now);
  const prevDone = prev ? s.sholat[dk]?.[prev.key] : false;

  const today = s.days[dk] ?? { ayat: 0, xp: 0 };
  const target = p.dailyTarget;
  const streak = streakOf(s);
  const review = needReview(s);
  const hafalCount = Object.values(s.hafalan).filter((h) => h.status === 'hafal' || h.status === 'lancar').length;
  const st = s.setorTarget;
  const sName = (n: number) => surahs?.find((x) => x.nomor === n)?.namaLatin ?? `Surat ${n}`;
  const lastCount = s.lastRead ? surahs?.find((x) => x.nomor === s.lastRead!.surah)?.jumlahAyat : undefined;
  const ram = useMemo(() => ramadhanInfo(now, (y) => s.ramadhan[y]?.shift ?? 0), [dk, s.ramadhan]); // eslint-disable-line react-hooks/exhaustive-deps
  const dz = s.dzikir[dk];
  const hourNow = now.getHours();
  const dzKey = hourNow >= 15 || hourNow < 3 ? 'petang' : 'pagi';
  const dzikirSub = dz?.[dzKey]?.length ? `${dz[dzKey].length}/19 dzikir ${dzKey}` : `Dzikir ${dzKey} & doa harian`;
  const dateStr = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const [loc, setLoc] = useState(false);
  const [psOpen, setPsOpen] = useState(false);
  const pf = useProfiles();
  const [locBusy, setLocBusy] = useState(false);
  const locate = async () => {
    setLocBusy(true);
    try {
      await requestDeviceLocation();
    } catch {
      setLoc(true);
    }
    setLocBusy(false);
  };

  const markPrev = () =>
    prev &&
    setState((x) => ({ ...x, sholat: { ...x.sholat, [dk]: { ...(x.sholat[dk] || {}), [prev.key]: true } } }));

  return (
    <div>
      <header className="relative bg-teal-deep dark:bg-teal-deep text-white px-4 md:px-8 pt-4 pb-24 rounded-b-[36px] overflow-hidden">
        <svg aria-hidden width="260" height="260" viewBox="0 0 260 260" className="absolute -right-24 -top-16 opacity-10">
          <path d="M130 10a120 120 0 1 0 0 240 95 95 0 1 1 0-240z" fill="#fff" />
        </svg>
        <div className="relative max-w-3xl mx-auto">
          <div className="flex items-center justify-between md:hidden">
            <span className="flex items-center gap-2">
              <LogoMark />
              <span className="font-display text-lg font-bold">CintaQuran</span>
            </span>
            <Link to="/profil" aria-label="Profil & pengaturan" className="w-11 h-11 rounded-2xl border border-white/20 bg-white/10 flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </Link>
          </div>
          <button onClick={() => setPsOpen(true)} className="mt-4 inline-flex items-center gap-2 h-10 pl-1 pr-3 rounded-full bg-white/10 border border-white/15 text-sm font-bold" aria-label="Ganti profil pengguna">
            <span className={'w-8 h-8 rounded-full text-white font-display font-bold flex items-center justify-center ' + AVA[(pf.list.find((x) => x.id === pf.active)?.color ?? 0) % AVA.length]}>{initial(p.name || 'P')}</span>
            {p.name || 'Profil'}
            {pf.list.length > 1 ? ` · ${pf.list.length} profil` : ''} ▾
          </button>
          <p className="mt-3 text-[13px] font-semibold text-white/70">
            {dateStr} · {hijriToday(now)}
          </p>
          <h1 className="font-display text-[26px] md:text-3xl font-bold leading-tight mt-0.5 mb-4">Assalamu'alaikum{p.name ? `, ${p.name}` : ''}</h1>
          <Link to="/sholat" aria-label="Jadwal sholat hari ini" className="grid grid-cols-5 gap-1 p-1 rounded-[20px] bg-white/10 border border-white/15">
            {np.today.map((x) => {
              const on = x.key === np.key;
              return (
                <span key={x.key} className={'flex flex-col items-center gap-0.5 py-2.5 rounded-2xl ' + (on ? 'bg-coral' : '')}>
                  <span className={'text-[11px] font-bold ' + (on ? 'text-white' : 'text-white/60')}>{x.name}</span>
                  <span className="font-display text-[17px] font-bold">{fmtTime(x.time, p.tz)}</span>
                </span>
              );
            })}
          </Link>
          <p className="mt-2.5 text-[13px] font-bold">
            {np.name} dalam <span className="text-[#FFB49E]">{left}</span> ·{' '}
            <button onClick={() => setLoc(true)} className="underline underline-offset-2 decoration-white/40" aria-label={`Lokasi jadwal sholat: ${p.city}. Ketuk untuk ganti`}>
              {p.city}
            </button>
            {prev && !prevDone && (
              <>
                {' · '}
                <button onClick={markPrev} className="underline underline-offset-2">
                  Tandai sholat {prev.name}
                </button>
              </>
            )}
            {prev && prevDone && <span className="text-white/70"> · {prev.name} sudah ditandai</span>}
          </p>
          {!p.locMode && (
            <div className="mt-3 rounded-2xl bg-white/10 p-3 flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-bold flex-1 min-w-[200px]">Jadwal sholat masih untuk {p.city}. Sesuaikan dengan kotamu?</p>
              <button onClick={locate} disabled={locBusy} className="h-10 px-3.5 rounded-xl bg-coral text-white text-[13px] font-extrabold">
                {locBusy ? 'Mencari…' : 'Pakai lokasi HP'}
              </button>
              <button onClick={() => setLoc(true)} className="h-10 px-3.5 rounded-xl bg-white/15 text-[13px] font-extrabold">
                Pilih kota
              </button>
            </div>
          )}
        </div>
      </header>

      <Page>
        <div className="-mt-16 relative flex flex-col gap-6">
          <section className="card p-4.5 p-[18px]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="kicker text-coral">Target hafalan hari ini</p>
                <p className="font-display text-xl font-bold mt-1 leading-tight">{st ? `${st.name} ayat ${st.from}–${st.to}` : `${target} ayat baru`}</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-sun-soft text-coral-ink text-[13px] font-extrabold shrink-0">
                <Icon name="flame" size={18} />
                {streak} hari
              </span>
            </div>
            <div role="img" aria-label={`${today.ayat} dari ${target} ayat`} className="flex gap-1.5 mt-3.5 mb-1.5">
              {Array.from({ length: target }, (_, i) => (
                <span key={i} className={'flex-1 h-2.5 rounded-md ' + (i < today.ayat ? 'bg-teal' : 'bg-line')} />
              ))}
            </div>
            <p className="text-xs font-bold text-muted mb-3.5">
              {Math.min(today.ayat, target)} dari {target} ayat · +{today.xp} XP hari ini
            </p>
            <Link to={st ? `/setor/${st.surah}?from=${st.from}&to=${st.to}` : '/setor'} className="btn-coral w-full min-h-[50px] text-[15px]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
              Setor hafalan sekarang
            </Link>
          </section>

          <section aria-labelledby="lanjut-h">
            <h2 id="lanjut-h" className="font-display text-lg font-bold mb-2.5">
              Lanjutkan
            </h2>
            <div className="flex md:grid md:grid-cols-3 gap-3 -mr-4 md:mr-0 pr-4 md:pr-0 overflow-x-auto scrollbar-none snap-x pb-2">
              {s.lastRead ? (
                <ContCard to={p.readMode === 'mushaf' && s.lastRead.page ? `/mushaf/${s.lastRead.page}` : `/quran/${s.lastRead.surah}?ayat=${s.lastRead.ayah}`} icon="quran" tint="bg-teal-soft" kicker="Baca" title={s.lastRead.name} sub={p.readMode === 'mushaf' && s.lastRead.page ? `Halaman ${s.lastRead.page} dari 604` : `Ayat ${s.lastRead.ayah}${lastCount ? ` dari ${lastCount}` : ''}`} pct={lastCount ? (s.lastRead.ayah / lastCount) * 100 : 10} />
              ) : (
                <ContCard to={p.readMode === 'mushaf' ? '/mushaf/1' : '/quran/1'} icon="quran" tint="bg-teal-soft" kicker="Baca" title="Al-Fatihah" sub="Mulai membaca" pct={0} />
              )}
              {review[0] ? (
                <ContCard to={`/setor/${review[0].surah}`} icon="repeat" tint="bg-sky-soft" kicker="Murojaah" title={sName(review[0].surah)} sub={daysSince(review[0].lastReview) === Infinity ? 'Belum pernah diulang' : `Terakhir diulang ${daysSince(review[0].lastReview)} hari lalu`} pct={60} />
              ) : (
                <ContCard to="/hafalanku" icon="repeat" tint="bg-sky-soft" kicker="Murojaah" title="Hafalanku" sub={`${hafalCount} surat sudah hafal`} pct={(hafalCount / 37) * 100} />
              )}
              <ContCard to="/main" icon="game" tint="bg-lilac-soft" kicker="Main" title="Sambung Ayat" sub={s.bestScore.sambung_ayat ? `Skor terbaik ${s.bestScore.sambung_ayat}` : 'Uji hafalan sambil main'} pct={s.bestScore.sambung_ayat ?? 0} />
            </div>
          </section>

          {ram && (ram.active || ram.daysLeft <= 45) && (
            <Link to="/ramadhan" className="rounded-[24px] bg-sun-soft p-4 flex items-center gap-3">
              <span className="w-12 h-12 rounded-2xl bg-card flex items-center justify-center shrink-0">
                <Icon name="moon" size={32} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-display text-lg font-bold">{ram.active ? `Ramadhan hari ke-${ram.dayNum}` : `Ramadhan ${ram.daysLeft} hari lagi`}</span>
                <span className="block text-xs font-semibold text-muted">{ram.active ? 'Imsakiyah, tracker puasa & target khatam' : 'Siapkan target khatam & lihat imsakiyah'}</span>
              </span>
              <span className="text-coral font-extrabold text-sm">Buka →</span>
            </Link>
          )}

          <section aria-labelledby="jelajah-h">
            <h2 id="jelajah-h" className="font-display text-lg font-bold mb-2.5">
              Jelajahi
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <Tile to="/quran" icon="quran" tint="bg-teal-soft" label="Al-Qur'an" sub="Baca & tafsir" />
              <Tile to="/setor?mode=hafal" icon="layers" tint="bg-sky-soft" label="Hafalkan" sub="Hafalan terpandu" />
              <Tile to="/hafalanku" icon="trophy" tint="bg-sun-soft" label="Hafalanku" sub={`${hafalCount} surat hafal`} />
              <Tile to="/main" icon="game" tint="bg-lilac-soft" label="Main" sub="9 permainan" />
              <Tile to="/dzikir" icon="tasbih" tint="bg-coral-soft" label="Dzikir & Doa" sub={dzikirSub} />
              <Tile to="/tasbih" icon="repeat" tint="bg-rose-soft" label="Tasbih" sub="Penghitung dzikir" />
              <Tile to="/sholat" icon="mosque" tint="bg-teal-soft" label="Jadwal Sholat" sub={p.city} />
              <Tile to="/kiblat" icon="compass" tint="bg-sky-soft" label="Kiblat" sub="Arah kiblat" />
              <Tile to="/dengar" icon="repeat" tint="bg-coral-soft" label="Dengar & Ulang" sub="Murottal berulang" />
              <Tile to="/tilawah" icon="book2" tint="bg-sun-soft" label="Tilawah" sub={`${s.tilawah?.[dk]?.length ?? 0}/${p.tilawahTarget ?? 4} halaman hari ini`} />
              <Tile to="/asmaul-husna" icon="star" tint="bg-teal-soft" label="Asmaul Husna" sub="99 nama Allah" />
              <Tile to="/cari" icon="search" tint="bg-lilac-soft" label="Cari Ayat" sub="Kata, nomor, Arab" />
            </div>
          </section>

          <section className="relative w-full md:max-w-xl md:mx-auto bg-teal-deep text-white rounded-t-[160px] rounded-b-[26px] px-6 pt-11 pb-5 text-center overflow-hidden">
            <svg aria-hidden width="300" height="150" viewBox="0 0 300 150" className="absolute left-1/2 top-3 -translate-x-1/2 opacity-15">
              <path d="M10 150V90C10 40 80 10 150 10s140 30 140 80v60" fill="none" stroke="#fff" strokeWidth="2" />
              <path d="M30 150V95c0-40 60-65 120-65s120 25 120 65v55" fill="none" stroke="#fff" strokeWidth="1.5" />
            </svg>
            <p className="relative kicker text-[#FFB49E]">Ayat hari ini</p>
            {ayat ? (
              <>
                <p lang="ar" dir="rtl" className="relative font-arabic text-[30px] md:text-[34px] leading-[1.9] mt-2 mb-1">
                  {ayat.ar}
                </p>
                <p className="relative text-[15px] font-semibold leading-relaxed text-white/90">“{ayat.id}”</p>
                <p className="relative text-xs font-bold text-white/60 mt-1.5 mb-3.5">{ayat.ref}</p>
                <div className="relative flex gap-2 justify-center">
                  <Link to={`/quran/${ayat.surah}`} className="btn bg-white/10 border border-white/25 text-white">
                    Buka surat
                  </Link>
                  <button className="btn bg-white text-teal-deep" onClick={() => shareAyatCard({ arab: ayat.ar, arti: ayat.id, ref: ayat.ref })}>
                    Bagikan kartu
                  </button>
                </div>
              </>
            ) : (
              <div className="relative h-32 flex items-center justify-center text-sm text-white/60">Memuat ayat…</div>
            )}
          </section>

          <div className="grid md:grid-cols-2 gap-3">
            <Link to="/ramadhan" className="card rounded-[20px] p-3.5 flex items-center gap-3">
              <span className="w-11 h-11 rounded-[14px] bg-sun-soft flex items-center justify-center shrink-0">
                <Icon name="moon" size={28} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">Mode Ramadhan</span>
                <span className="block text-xs font-semibold text-muted truncate">{ram ? (ram.active ? `Hari ke-${ram.dayNum}` : `${ram.daysLeft} hari lagi`) : 'Imsakiyah & tracker'}</span>
              </span>
            </Link>
            <a href={waLink('bantuan')} target="_blank" rel="noopener noreferrer" className="card rounded-[20px] p-3.5 flex items-center gap-3">
              <span className="w-11 h-11 rounded-[14px] bg-[#25D366] flex items-center justify-center shrink-0">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff" aria-hidden>
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.2z" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">Butuh bantuan?</span>
                <span className="block text-xs font-semibold text-muted truncate">Chat admin CintaQuran di WhatsApp</span>
              </span>
            </a>
          </div>
        </div>
      </Page>
      <LocationSheet open={loc} onClose={() => setLoc(false)} />
      <ProfileSheet open={psOpen} onClose={() => setPsOpen(false)} />
    </div>
  );
}
