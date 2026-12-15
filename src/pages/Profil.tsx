import { useRef, useState } from 'react';
import { IosInstallSheet, useInstall } from '../components/InstallPrompt';
import { shareProgressCard } from '../lib/sharecard';
import { APP_VERSION, waLink } from '../lib/support';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import { fetchSurah, fetchSurahList } from '../lib/quran';
import { dayKey, exportData, importData, levelOf, setProfile, setState, streakOf, useProfiles, useStore } from '../lib/store';
import { ProfileSheet } from '../components/ProfileSwitch';
import { LocationSheet } from './Sholat';

export default function Profil() {
  const s = useStore((x) => x);
  const p = s.profile;
  const [loc, setLoc] = useState(false);
  const [ps, setPs] = useState(false);
  const pf = useProfiles();
  const [dl, setDl] = useState<{ n: number; err: number } | null>(null);
  const lv = levelOf(s.xp);
  const ins = useInstall();
  const fileRef = useRef<HTMLInputElement>(null);
  const [impMsg, setImpMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const hafalCount = Object.values(s.hafalan).filter((h) => h.status === 'hafal' || h.status === 'lancar').length;

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    if (!confirm('Pulihkan data dari file ini? Progres di perangkat ini akan diganti isi file cadangan.')) return;
    try {
      setImpMsg({ ok: true, text: await importData(f) });
    } catch (e) {
      setImpMsg({ ok: false, text: (e as Error).message });
    }
    if (fileRef.current) fileRef.current.value = '';
  };
  const dk = dayKey();
  const udzur = !!s.days[dk]?.udzur;

  const download = async () => {
    setDl({ n: 0, err: 0 });
    try {
      await fetchSurahList();
    } catch {
      setDl({ n: 0, err: 114 });
      return;
    }
    let n = 0, err = 0;
    for (let i = 1; i <= 114; i++) {
      try {
        await fetchSurah(i);
        n++;
      } catch {
        err++;
      }
      setDl({ n, err });
    }
  };

  return (
    <Page>
      <PageHeader title="Profil" kicker={`Level ${lv.level} · ${lv.title}`} />

      <div className="grid md:grid-cols-2 gap-4">
        <section className="card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-extrabold">Profil pengguna</span>
              <span className="block text-xs font-semibold text-muted">{pf.list.length} profil di HP ini · aktif: {p.name || 'Tanpa nama'}</span>
            </span>
            <button className="btn-ghost" onClick={() => setPs(true)}>
              Ganti / tambah
            </button>
          </div>
          <label className="text-sm font-extrabold">
            Nama panggilan
            <input value={p.name} onChange={(e) => setProfile({ name: e.target.value.slice(0, 24) })} placeholder="Contoh: Agus" className="block w-full mt-1.5 min-h-[46px] px-3 rounded-xl border border-line bg-bg text-ink font-semibold" />
          </label>
          <div>
            <p className="text-sm font-extrabold mb-1.5">Target hafalan per hari</p>
            <div className="flex gap-2">
              {[3, 5, 7, 10].map((n) => (
                <button key={n} aria-pressed={p.dailyTarget === n} onClick={() => setProfile({ dailyTarget: n })} className={'btn flex-1 border ' + (p.dailyTarget === n ? 'bg-teal text-white border-teal' : 'bg-card border-line')}>
                  {n} ayat
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-extrabold">Lokasi jadwal sholat</span>
              <span className="block text-xs font-semibold text-muted">{p.city}</span>
            </span>
            <button className="btn-ghost" onClick={() => setLoc(true)}>
              Ganti
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-extrabold">Bunyi & ucapan</span>
              <span className="block text-xs font-semibold text-muted">Bunyi saat memilih, benar, atau salah</span>
            </span>
            <button role="switch" aria-checked={p.sound !== false} aria-label="Bunyi" onClick={() => setProfile({ sound: p.sound === false })} className={'w-14 h-8 rounded-full p-1 transition ' + (p.sound !== false ? 'bg-teal' : 'bg-line')}>
              <span className={'block w-6 h-6 rounded-full bg-white transition ' + (p.sound !== false ? 'translate-x-6' : '')} />
            </button>
          </div>
          <label className="text-sm font-extrabold">
            Nomor WA guru / orang tua <span className="font-semibold text-muted">(opsional)</span>
            <input type="tel" inputMode="tel" value={p.reportWa ?? ''} onChange={(e) => setProfile({ reportWa: e.target.value.slice(0, 20) })} placeholder="08xxxxxxxxxx" className="block w-full mt-1.5 min-h-[46px] px-3 rounded-xl border border-line bg-bg text-ink font-semibold" />
            <span className="block text-[11px] font-semibold text-muted mt-1">Laporan setoran langsung terkirim ke nomor ini. Kosongkan untuk memilih kontak sendiri.</span>
          </label>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-extrabold">Mode gelap</span>
            <button role="switch" aria-checked={p.dark} aria-label="Mode gelap" onClick={() => setProfile({ dark: !p.dark })} className={'w-14 h-8 rounded-full p-1 transition ' + (p.dark ? 'bg-teal' : 'bg-line')}>
              <span className={'block w-6 h-6 rounded-full bg-white transition ' + (p.dark ? 'translate-x-6' : '')} />
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <Icon name="flame" size={36} />
              <div>
                <p className="font-display text-xl font-bold">{streakOf(s)} hari beruntun</p>
                <p className="text-xs font-semibold text-muted">Total {s.xp} XP</p>
              </div>
            </div>
            <button
              aria-pressed={udzur}
              onClick={() => setState((x) => ({ ...x, days: { ...x.days, [dk]: { ...(x.days[dk] || { ayat: 0, xp: 0 }), udzur: !udzur } } }))}
              className={'btn w-full mt-4 border ' + (udzur ? 'bg-sun-soft border-sun' : 'bg-card border-line')}
            >
              {udzur ? 'Hari ini ditandai hari udzur' : 'Tandai hari ini sebagai hari udzur'}
            </button>
            <p className="text-xs text-muted mt-2 leading-relaxed">Sedang sakit, haid, atau safar? Tandai hari udzur supaya streak kamu tidak hangus.</p>
          </div>

          <div className="card p-5">
            <p className="text-sm font-extrabold">Simpan Al-Qur'an untuk offline</p>
            <p className="text-xs text-muted mt-1 leading-relaxed">Unduh teks, latin, dan terjemahan 114 surat (audio tetap butuh internet).</p>
            {dl ? (
              <div className="mt-3">
                <div className="h-2.5 rounded-full bg-line overflow-hidden">
                  <div className="h-full bg-teal" style={{ width: `${((dl.n + dl.err) / 114) * 100}%` }} />
                </div>
                <p className="text-xs font-bold mt-1.5">
                  {dl.n}/114 surat tersimpan{dl.err ? ` · ${dl.err} gagal (cek internet lalu ulangi)` : ''}
                </p>
              </div>
            ) : (
              <button className="btn-teal mt-3 w-full" onClick={download}>
                Unduh semua surat
              </button>
            )}
          </div>

          <div className="card p-5">
            <p className="text-sm font-extrabold">Cadangan data</p>
            <p className="text-xs text-muted mt-1 leading-relaxed">Semua progres tersimpan di perangkat ini. Simpan file cadangan supaya bisa dipindah ke HP lain atau dipulihkan kalau data browser terhapus.</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button className="btn-teal" onClick={exportData}>
                Ekspor data
              </button>
              <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
                Impor data
              </button>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Pilih file cadangan" onChange={(e) => onImport(e.target.files?.[0])} />
            {impMsg && <p className={'text-xs font-bold mt-2 ' + (impMsg.ok ? 'text-teal' : 'text-danger')}>{impMsg.text}</p>}
          </div>

          <div className="card p-5">
            <p className="text-sm font-extrabold">Hapus semua progres</p>
            <p className="text-xs text-muted mt-1">XP, streak, hafalan, dan tanda ayat di perangkat ini akan hilang.</p>
            <button
              className="btn mt-3 w-full bg-danger-soft text-danger"
              onClick={() => {
                if (confirm('Yakin hapus semua progres? Ini tidak bisa dibatalkan.')) {
                  localStorage.removeItem('cintaquran_v2');
                  location.reload();
                }
              }}
            >
              Hapus progres
            </button>
          </div>
        </section>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mt-4">
        <section className="card p-5">
          <p className="text-sm font-extrabold">Bantuan & dukungan</p>
          <p className="text-xs text-muted mt-1">Langsung terhubung ke WhatsApp admin CintaQuran.</p>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <a className="btn bg-[#25D366] text-white" href={waLink('bantuan')} target="_blank" rel="noopener noreferrer">Tanya admin</a>
            <a className="btn bg-coral-soft text-ink" href={waLink('dukung')} target="_blank" rel="noopener noreferrer">Dukung kami</a>
          </div>
        </section>
        <section className="card p-5 flex flex-col gap-3">
          <p className="text-sm font-extrabold">Aplikasi</p>
          {ins.installed ? (
            <p className="text-xs font-bold text-teal">CintaQuran sudah terpasang sebagai aplikasi.</p>
          ) : ins.canInstall ? (
            <button className="btn-coral" onClick={ins.install}>Pasang sebagai aplikasi</button>
          ) : (
            <p className="text-xs text-muted">Untuk memasang: buka menu browser (⋮) lalu pilih “Tambahkan ke layar utama” / “Instal aplikasi”.</p>
          )}
          <button className="btn-ghost" onClick={() => shareProgressCard({ name: p.name, streak: streakOf(s), hafal: hafalCount, xp: s.xp, level: `Level ${lv.level} · ${lv.title}` })}>
            Bagikan kartu progresku
          </button>
        </section>
      </div>
      <IosInstallSheet open={ins.iosHelp} onClose={ins.closeIosHelp} />

      <footer className="text-center mt-10 text-xs text-muted font-semibold">
        <p>CintaQuran · gratis & tanpa iklan</p>
        <p className="mt-1">versi {APP_VERSION} · by: agustriian</p>
      </footer>
      <LocationSheet open={loc} onClose={() => setLoc(false)} />
      <ProfileSheet open={ps} onClose={() => setPs(false)} />
    </Page>
  );
}
