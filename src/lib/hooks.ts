import { useCallback, useEffect, useState } from 'react';
import { fetchSurah, fetchSurahList, type Surah, type SurahDetail } from './quran';

export function useSurahList() {
  const [data, setData] = useState<Surah[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(null);
    fetchSurahList()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [n]);
  return { data, error, retry: useCallback(() => setN((x) => x + 1), []) };
}

export function useSurah(nomor: number | null) {
  const [data, setData] = useState<SurahDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!nomor) return;
    let alive = true;
    setData(null);
    setError(null);
    fetchSurah(nomor)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [nomor, n]);
  return { data, error, retry: useCallback(() => setN((x) => x + 1), []) };
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
