// Membangun data mushaf per halaman untuk CintaQuran.
// Tata letak: Mushaf Madinah cetakan 1405 H (KFGQPC V1, "QPC1") — sama dengan mushaf cetak
// yang banyak beredar di Indonesia dan aplikasi Quran Best. Sumber: dataset zonetecde/mushaf-layout
// (branch v2, folder mushaf/QPC1, diambil dari Quran.com). Font halaman: KFGQPC V1 (QCF_P001–604).
//
// Pemakaian: node scripts/build_mushaf.mjs <dir mushaf-layout> <dir @quran.ws/text> public/mushaf
//
// Format keluaran NNN.json = array baris:
//   ["h", surat]            kepala surat
//   ["b", surat]            basmalah (font QPC1BSML, glyph di meta.bsml)
//   [ seg, seg, ... ]       baris teks; seg = ["surat:ayat", kata..., akhir?]
//                           kata = [glyph, teks, posisi]; akhir = ["e", glyph] tanda akhir ayat
import fs from 'fs';
import path from 'path';

const [layoutDir, qwsDir, outDir] = process.argv.slice(2);
const { Mushaf } = await import(path.join(qwsDir, 'quran-text.js'));
const qws = Mushaf.fromJson(JSON.parse(fs.readFileSync(path.join(qwsDir, 'data/hafs.json'), 'utf8')));

const JUZ_START = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 83], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];
const juzOf = (s, a) => { let j = 1; JUZ_START.forEach(([x, y], i) => { if (s > x || (s === x && a >= y)) j = i + 1; }); return j; };

const DIG = /^[٠-٩]+$/;
const END = / [٠-٩]+$/;
fs.mkdirSync(outDir, { recursive: true });
const pages = [];
let bsml = null;
let ends = 0;
for (let p = 1; p <= 604; p++) {
  const src = JSON.parse(fs.readFileSync(path.join(layoutDir, 'mushaf/QPC1', `page-${String(p).padStart(3, '0')}.json`), 'utf8'));
  const out = [];
  let first = null;
  let nextSurah = null;
  src.lines.forEach((l, i) => {
    if (l.type === 'surah-header') { nextSurah = Number(l.surah); out.push(['h', nextSurah]); return; }
    if (l.type === 'basmala') {
      bsml ??= l.qpcV1;
      // basmalah milik surat dari kepala surat sebelumnya (atau baris teks sesudahnya)
      let s = nextSurah;
      if (!s) { const nx = src.lines.slice(i).find((x) => x.type === 'text'); s = Number(nx.words[0].location.split(':')[0]); }
      out.push(['b', s]);
      return;
    }
    const segs = [];
    for (const w of l.words) {
      const [s, a, pos] = w.location.split(':').map(Number);
      const key = `${s}:${a}`;
      first ??= [s, a];
      let seg = segs[segs.length - 1];
      if (!seg || seg[0] !== key) { seg = [key]; segs.push(seg); }
      const g = w.qpcV1.split(' ');
      if (DIG.test(w.word)) { seg.push(['e', g.join('')]); ends++; continue; }
      let text = w.word.replace(/^۞\s*/, '');
      let glyph = g.join('');
      if (END.test(w.word)) { text = text.replace(END, ''); glyph = g.slice(0, -1).join(''); seg.push([glyph, text, pos]); seg.push(['e', g[g.length - 1]]); ends++; continue; }
      seg.push([glyph, text, pos]);
    }
    out.push(segs);
  });
  pages.push([first[0], first[1], juzOf(first[0], first[1])]);
  fs.writeFileSync(path.join(outDir, `${String(p).padStart(3, '0')}.json`), JSON.stringify(out));
}
const surahs = [];
for (let s = 1; s <= 114; s++) { const su = qws.surah(s); surahs.push([su.nameAr, su.ayahCount]); }
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify({ layout: 'QPC1-1405H', pages, surahs, bsml }));
console.log('ayat ends', ends, 'bsml', bsml);
