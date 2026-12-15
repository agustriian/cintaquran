import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import { useSurahList } from '../lib/hooks';
import { fetchSurah, normalizeArabic, type SurahDetail } from '../lib/quran';

const simple = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const latinKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Cari ayat: lewat nomor (2:255, "yasin 9"), kata terjemahan, latin, atau teks Arab. */
export default function Cari() {
  const { data: list } = useSurahList();
  const [q, setQ] = useState('');
  const [all, setAll] = useState<SurahDetail[]>([]);
  const [prog, setProg] = useState(0);
  const started = useRef(false);

  // unduh semua surat sekali (tersimpan offline setelahnya)
  const ensure = () => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const out: SurahDetail[] = [];
      for (let i = 1; i <= 114; i++) {
        try {
          out.push(await fetchSurah(i));
        } catch {
          /* lewati surat yang gagal */
        }
        setProg(i);
        if (i % 10 === 0 || i === 114) setAll([...out]);
      }
    })();
  };
  useEffect(() => {
    if (q.trim().length >= 3) ensure();
  }, [q]);

  // lompat langsung: "2:255", "2 255", "yasin 9", "al-kahfi"
  const direct = useMemo(() => {
    if (!list) return null;
    const t = q.trim();
    const m = t.match(/^(\d{1,3})\s*[:\s.]\s*(\d{1,3})$/);
    if (m) {
      const s = list.find((x) => x.nomor === Number(m[1]));
      if (s && Number(m[2]) <= s.jumlahAyat) return { s, a: Number(m[2]) };
    }
    const m2 = t.match(/^(.*?)[\s:]+(\d{1,3})$/);
    const name = latinKey(m2 ? m2[1] : t);
    if (name.length >= 3) {
      const s = list.find((x) => latinKey(x.namaLatin).replace(/^(al|an|ar|as|asy|at|az|ad|adh|ash)/, '').startsWith(name.replace(/^(al|an|ar|as|asy|at|az|ad|adh|ash)/, '')));
      if (s) return { s, a: m2 ? Math.min(Number(m2[2]), s.jumlahAyat) : 1 };
    }
    return null;
  }, [q, list]);

  const results = useMemo(() => {
    const t = q.trim();
    if (t.length < 3 || !all.length) return [];
    const isAr = /[؀-ۿ]/.test(t);
    const out: { s: SurahDetail; n: number; ar: string; id: string }[] = [];
    if (isAr) {
      const k = normalizeArabic(t);
      for (const s of all) for (const a of s.ayat) if (normalizeArabic(a.teksArab).includes(k)) out.push({ s, n: a.nomorAyat, ar: a.teksArab, id: a.teksIndonesia });
    } else {
      const words = simple(t).split(' ').filter(Boolean);
      for (const s of all)
        for (const a of s.ayat) {
          const hay = simple(a.teksIndonesia + ' ' + a.teksLatin);
          if (words.every((w) => hay.includes(w))) out.push({ s, n: a.nomorAyat, ar: a.teksArab, id: a.teksIndonesia });
        }
    }
    return out.slice(0, 80);
  }, [q, all]);

  const loading = q.trim().length >= 3 && prog < 114;
  const mark = (text: string) => {
    const words = simple(q).split(' ').filter((w) => w.length > 1);
    if (!words.length) return text;
    const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return text.split(re).map((p, i) => (i % 2 ? <mark key={i} className="bg-sun-soft text-ink rounded px-0.5">{p}</mark> : p));
  };

  return (
    <Page>
      <PageHeader title="Cari Ayat" kicker="Nomor, kata terjemahan, atau teks Arab" back="/" />
      <div className="flex items-center gap-2 min-h-[52px] px-3 rounded-2xl bg-card border-2 border-teal mb-2">
        <Icon name="search" size={24} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="mis. 2:255, yasin 9, sabar, rezeki" aria-label="Cari ayat" className="flex-1 bg-transparent outline-none text-base font-semibold" />
      </div>
      <p className="text-xs font-semibold text-muted mb-4">Contoh: <b>sabar</b>, <b>orang tua</b>, <b>Al-Mulk 1</b>, <b>36:1</b>, atau ketik huruf Arab.</p>

      {direct && (
        <Link to={`/quran/${direct.s.nomor}?ayat=${direct.a}`} className="card p-4 flex items-center gap-3 mb-3 bg-teal-soft border-teal">
          <Icon name="quran" size={36} />
          <span className="flex-1">
            <span className="block font-display text-lg font-bold">
              {direct.s.namaLatin} ayat {direct.a}
            </span>
            <span className="block text-xs font-semibold text-muted">Buka langsung · surat ke-{direct.s.nomor}</span>
          </span>
          <span lang="ar" dir="rtl" className="font-arabic text-2xl text-teal">
            {direct.s.nama}
          </span>
        </Link>
      )}

      {loading && (
        <div className="mb-3">
          <p className="text-xs font-bold text-muted mb-1">Menyiapkan data pencarian {prog}/114 surat (sekali saja, lalu bisa offline)…</p>
          <div className="h-2 rounded-full bg-line overflow-hidden">
            <div className="h-full bg-teal" style={{ width: `${(prog / 114) * 100}%` }} />
          </div>
        </div>
      )}

      {q.trim().length >= 3 && !loading && !results.length && !direct && <p className="text-sm font-semibold text-muted">Tidak ditemukan. Coba kata lain.</p>}
      {results.length > 0 && <p className="text-xs font-extrabold text-muted mb-2">{results.length >= 80 ? '80+ ayat' : `${results.length} ayat`} ditemukan</p>}
      <div className="flex flex-col gap-2">
        {results.map((r) => (
          <Link key={`${r.s.nomor}:${r.n}`} to={`/quran/${r.s.nomor}?ayat=${r.n}`} className="card p-4">
            <p className="text-xs font-extrabold text-teal mb-1">
              QS. {r.s.namaLatin} {r.s.nomor}:{r.n}
            </p>
            <p lang="ar" dir="rtl" className="font-quran text-xl leading-[2] text-right line-clamp-2">
              {r.ar}
            </p>
            <p className="text-sm font-semibold text-muted mt-1 line-clamp-3">{mark(r.id)}</p>
          </Link>
        ))}
      </div>
    </Page>
  );
}
