import { useEffect } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import QuranList from './pages/QuranList';
import QuranRead from './pages/QuranRead';
import Setor from './pages/Setor';
import SetorRun from './pages/SetorRun';
import Hafalanku from './pages/Hafalanku';
import GameHub from './pages/GameHub';
import GamePlay from './pages/GamePlay';
import Sholat from './pages/Sholat';
import Kiblat from './pages/Kiblat';
import Profil from './pages/Profil';
import Soon from './pages/Soon';
import { useStore } from './lib/store';

export default function App() {
  const dark = useStore((s) => s.profile.dark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0C191B' : '#0F5257');
  }, [dark]);

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/quran" element={<QuranList />} />
          <Route path="/quran/:surah" element={<QuranRead />} />
          <Route path="/setor" element={<Setor />} />
          <Route path="/setor/:surah" element={<SetorRun />} />
          <Route path="/hafalanku" element={<Hafalanku />} />
          <Route path="/main" element={<GameHub />} />
          <Route path="/main/play" element={<GamePlay />} />
          <Route path="/sholat" element={<Sholat />} />
          <Route path="/kiblat" element={<Kiblat />} />
          <Route path="/profil" element={<Profil />} />
          <Route path="/dzikir" element={<Soon title="Dzikir Pagi & Petang" />} />
          <Route path="*" element={<Soon title="Halaman tidak ditemukan" notFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
