import type { WordState } from '../lib/speech';
import type { RWord } from '../lib/useRecitation';
import Icon from './Icon';
import { QORI } from '../lib/quran';

/** Tampilan kata-kata ayat saat dibaca dari hafalan. */
export function ReciteWords({ words, st, ptr, mode = 'hidden', onWrongTap, size = 30 }: { words: RWord[]; st: WordState[]; ptr: number; mode?: 'hidden' | 'samar'; onWrongTap?: () => void; size?: number }) {
  return (
    <div dir="rtl" lang="ar" className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
      {words.map((w, i) => {
        const s = st[i];
        const cls = 'font-arabic leading-[1.9]';
        if (s === 'ok') return <span key={i} className={cls + ' text-teal'} style={{ fontSize: size }}>{w.text}</span>;
        if (s === 'peek') return <span key={i} className={cls + ' text-coral-ink'} style={{ fontSize: size }}>{w.text}</span>;
        if (s === 'skip' || s === 'wrong')
          return (
            <button key={i} onClick={onWrongTap} className={cls + ' text-danger bg-danger-soft border border-danger/50 rounded-xl px-2'} style={{ fontSize: size, lineHeight: 1.6 }}>
              {w.text}
            </button>
          );
        if (mode === 'samar') return <span key={i} className={cls + ' text-ink/15'} style={{ fontSize: size }}>{w.text}</span>;
        return <span key={i} aria-label="Kata belum dibaca" className={'inline-block h-[18px] rounded-full ' + (i === ptr ? 'bg-teal-soft ring-2 ring-teal ring-offset-2 ring-offset-card' : 'bg-line')} style={{ width: Math.max(28, Math.min(130, w.norm.length * 13)) }} />;
      })}
    </div>
  );
}

/** Tombol mic besar + tombol bantuan. */
export function MicControls({ supported, listening, onToggle, onPeek, onOk, onWrong, hint }: { supported: boolean; listening: boolean; onToggle: () => void; onPeek: () => void; onOk: () => void; onWrong: () => void; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-[13px] font-bold text-muted text-center min-h-[20px]" aria-live="polite">
        {hint}
      </p>
      <div className="flex items-center justify-center gap-5">
        <button onClick={onPeek} className="flex flex-col items-center gap-1 text-xs font-extrabold">
          <span className="w-12 h-12 rounded-2xl bg-card border border-line flex items-center justify-center">
            <Icon name="eye" size={28} />
          </span>
          Intip
        </button>
        {supported ? (
          <button aria-label={listening ? 'Berhenti merekam' : 'Mulai merekam'} aria-pressed={listening} onClick={onToggle} className={'w-[76px] h-[76px] rounded-full flex items-center justify-center transition ' + (listening ? 'bg-coral shadow-coral ring-8 ring-coral/25 animate-pulse' : 'bg-teal')}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              {listening ? <rect x="7" y="7" width="10" height="10" rx="2" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>}
            </svg>
          </button>
        ) : (
          <div className="flex gap-2">
            <button className="btn-teal" onClick={onOk}>Benar</button>
            <button className="btn bg-coral text-white" onClick={onWrong}>Salah</button>
          </div>
        )}
        <button onClick={onOk} className="flex flex-col items-center gap-1 text-xs font-extrabold">
          <span className="w-12 h-12 rounded-2xl bg-card border border-line flex items-center justify-center">
            <Icon name="check" size={28} />
          </span>
          Benar
        </button>
      </div>
      {supported && <p className="text-[11px] text-muted text-center">“Benar” = bacaanmu benar tapi tidak terdeteksi</p>}
    </div>
  );
}

export function QoriSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs font-extrabold">
      Qori
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-[40px] max-w-[220px] px-2 rounded-xl border border-line bg-card text-ink text-sm font-bold">
        {QORI.map((q) => (
          <option key={q.id} value={q.id}>
            {q.name}
          </option>
        ))}
      </select>
    </label>
  );
}
