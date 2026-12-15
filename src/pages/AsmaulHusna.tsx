import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Page, PageHeader } from '../components/ui';
import NAMES from '../data/asmaul-husna.json';

/** 99 Asmaul Husna dengan arti, plus tombol game tebak arti. */
export default function AsmaulHusna() {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const k = q.toLowerCase().replace(/[^a-z0-9]/g, '');
    return (NAMES as [string, string, string][]).map((n, i) => ({ n: i + 1, ar: n[0], lat: n[1], arti: n[2] })).filter((x) => !k || x.lat.toLowerCase().replace(/[^a-z0-9]/g, '').includes(k) || x.arti.toLowerCase().replace(/[^a-z0-9]/g, '').includes(k) || String(x.n) === k);
  }, [q]);
  return (
    <Page>
      <PageHeader title="Asmaul Husna" kicker="99 nama Allah yang indah" back="/" />
      <section className="rounded-[26px] bg-teal-deep text-white p-5 mb-4">
        <p className="text-sm font-semibold text-white/85 leading-relaxed">
          “Sesungguhnya Allah memiliki 99 nama, seratus kurang satu. Barang siapa menghitungnya (menghafal dan mengamalkannya), ia masuk surga.” <span className="text-white/60">(HR. Bukhari & Muslim)</span>
        </p>
        <Link to="/main/play" state={{ type: 'asmaul_husna', scope: { kind: 'random' } }} className="btn-coral mt-4">
          <Icon name="game" size={22} />
          Main tebak arti Asmaul Husna
        </Link>
      </section>
      <div className="flex items-center gap-2 min-h-[46px] px-3 rounded-2xl bg-card border border-line mb-3">
        <Icon name="search" size={22} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau arti, mis. rezeki" aria-label="Cari Asmaul Husna" className="flex-1 bg-transparent outline-none text-sm font-semibold" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
        {list.map((x) => (
          <div key={x.n} className="card p-3.5 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="w-7 h-7 rounded-lg bg-teal-soft text-teal text-xs font-extrabold flex items-center justify-center">{x.n}</span>
              <span lang="ar" dir="rtl" className="font-arabic text-[26px] text-teal leading-[1.7]">
                {x.ar}
              </span>
            </div>
            <p className="font-display font-bold leading-tight">{x.lat}</p>
            <p className="text-xs font-semibold text-muted leading-snug">{x.arti}</p>
          </div>
        ))}
      </div>
    </Page>
  );
}
