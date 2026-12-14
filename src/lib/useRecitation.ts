import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { arabicWords, normalizeArabic } from './quran';
import { createRecognizer, matchWords, speechSupported, type Matcher, type WordState } from './speech';

export interface RWord {
  text: string;
  norm: string;
}

/** Mencocokkan bacaan (suara) dengan satu teks Arab, kata per kata. */
export function useRecitation(arab: string | null) {
  const words: RWord[] = useMemo(() => (arab ? arabicWords(arab).map((t) => ({ text: t, norm: normalizeArabic(t).replace(/\s/g, '') })) : []), [arab]);
  const [st, setSt] = useState<WordState[]>([]);
  const [ptr, setPtr] = useState(0);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const m = useRef<Matcher>({ ptr: 0, miss: 0, carry: '' });
  const rec = useRef<ReturnType<typeof createRecognizer>>(null);
  const supported = speechSupported();

  const apply = useCallback((changes: [number, WordState][], p: number) => {
    setSt((prev) => {
      const n = [...prev];
      changes.forEach(([i, s]) => (n[i] = s));
      return n;
    });
    setPtr(p);
  }, []);

  const reset = useCallback(() => {
    setSt(words.map(() => 'hidden'));
    m.current = { ptr: 0, miss: 0, carry: '' };
    setPtr(0);
    setInterim('');
  }, [words]);

  useEffect(() => {
    reset();
    if (!words.length) return;
    const expected = words.map((w) => w.norm);
    const r = createRecognizer(
      (spoken) => {
        const res = matchWords(spoken, expected, m.current);
        m.current = res.m;
        apply(res.changes, res.m.ptr);
      },
      setInterim,
      (s, msg) => {
        setListening(s === 'listening');
        if (msg) setErr(msg);
      },
    );
    rec.current = r;
    return () => r?.stop();
  }, [words, reset, apply]);

  const done = words.length > 0 && ptr >= words.length;
  useEffect(() => {
    if (done) rec.current?.stop();
  }, [done]);

  const reveal = useCallback(
    (state: WordState) => {
      const i = m.current.ptr;
      if (i >= words.length) return;
      m.current = { ptr: i + 1, miss: 0, carry: '' };
      apply([[i, state]], i + 1);
    },
    [words.length, apply],
  );

  const revealAll = useCallback(() => {
    setSt((prev) => prev.map((s) => (s === 'hidden' ? 'peek' : s)));
    m.current = { ptr: words.length, miss: 0, carry: '' };
    setPtr(words.length);
  }, [words.length]);

  return {
    words,
    st,
    ptr,
    done,
    listening,
    interim,
    err,
    supported,
    start: () => {
      setErr(null);
      rec.current?.start();
    },
    stop: () => rec.current?.stop(),
    reset,
    reveal,
    revealAll,
    okCount: st.filter((s) => s === 'ok').length,
    missCount: st.filter((s) => s === 'skip' || s === 'wrong').length,
  };
}
