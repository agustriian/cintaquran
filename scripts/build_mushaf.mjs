// Build per-page mushaf JSON: layout (lines, header/bismillah slots) from quran-qcf4 JSON (MIT),
// word text from @quran.ws/text Hafs dataset (CC-BY-4.0), rendered with KFGQPC Hafs font.
import fs from 'fs'; import path from 'path';
const [qcfDir, qwsDir, outDir] = process.argv.slice(2);
const { Mushaf, ayahMark } = await import(path.join(qwsDir, 'quran-text.js'));
const m = Mushaf.fromJson(JSON.parse(fs.readFileSync(path.join(qwsDir, 'data/hafs.json'), 'utf8')));
fs.mkdirSync(outDir, { recursive: true });
let mismatch = 0, total = 0; const index = [];
for (let p = 1; p <= 604; p++) {
  const q = JSON.parse(fs.readFileSync(path.join(qcfDir, 'pages', String(p).padStart(3, '0') + '.json'), 'utf8'));
  const lines = [];
  for (const L of q.lines) {
    const ws = L.words;
    const t0 = ws[0].type;
    if (t0 === 'surah_header') { lines.push({ t: 'h', s: ws[0].sura }); continue; }
    if (t0 === 'bismillah') { lines.push({ t: 'b', s: ws[0].sura }); continue; }
    const out = [];
    for (const w of ws) {
      if (w.type === 'quarter') continue; // ۞ comes with the next word's marks
      const [s, a] = w.verse_key.split(':').map(Number);
      if (w.type === 'end') { out.push({ k: w.verse_key, e: ayahMark(a).slice(1) }); continue; }
      if (w.text === '#1969') continue; // ۩ already rendered as a mark on its word
      let pos = w.position;
      if (w.verse_key === '15:7') { if (pos === 2) continue; if (pos > 2) pos -= 1; }
      total++;
      let text;
      try { const ay = m.ayah(s, a); const wd = ay.word(pos); text = wd.render(true); }
      catch (e) { mismatch++; text = w.text; }
      out.push({ k: w.verse_key, w: text });
    }
    const segs = [];
    for (const x of out) {
      let last = segs[segs.length - 1];
      if (!last || last[0] !== x.k) { last = [x.k]; segs.push(last); }
      last.push(x.e ? Number(x.k.split(':')[1]) : x.w);
    }
    lines.push({ t: 'a', w: out, segs });
  }
  const keys = lines.flatMap(l => l.w ? l.w.filter(x => x.k).map(x => x.k) : []);
  const compact = lines.map(l => l.t === 'a' ? l.segs : [l.t, l.s]);
  index.push([keys[0] || null, q.surahs.map(s => s.id)]);
  fs.writeFileSync(path.join(outDir, String(p).padStart(3, '0') + '.json'), JSON.stringify(compact));
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index));
console.log('words', total, 'fallback', mismatch);
// meta: page starts + juz, surah names/ayah counts, basmalah words
const pages = [];
for (let p = 1; p <= 604; p++) { const pg = m.page(p); const a = pg.firstAyah; pages.push([a.surah.number, a.number, pg.juz ? pg.juz.number : null]); }
const surahs = [];
for (let s = 1; s <= 114; s++) { const su = m.surah(s); surahs.push([su.nameAr, su.ayahCount]); }
const basmalah = m.ayah(1, 1).wordList.map(w => w.render(true));
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify({ pages, surahs, basmalah }));
fs.unlinkSync(path.join(outDir, 'index.json'));
