import { useEffect } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Dengar from './pages/Dengar';
import Tilawah from './pages/Tilawah';
import AsmaulHusna from './pages/AsmaulHusna';
import Cari from './pages/Cari';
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
import HafalTerpandu from './pages/HafalTerpandu';
import Lisan from './pages/Lisan';
import Dzikir from './pages/Dzikir';
import Tasbih from './pages/Tasbih';
import Ramadhan from './pages/Ramadhan';
import Mushaf, { MushafGo } from './pages/Mushaf';
import InstallPrompt from './components/InstallPrompt';
import ToastHost from './components/Toast';
import { syncLocation } from './lib/location';

/** Mode lokasi otomatis: perbarui jadwal sholat saat aplikasi dibuka / kembali dibuka. */
function LocationSync() {
  useEffect(() => {
    syncLocation();
    const v = () => document.visibilityState === 'visible' && syncLocation();
    document.addEventListener('visibilitychange', v);
    return () => document.removeEventListener('visibilitychange', v);
  }, []);
  return null;
}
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
          <Route path="/mushaf/surah/:surah" element={<MushafGo />} />
          <Route path="/mushaf/:page" element={<Mushaf />} />
          <Route path="/setor" element={<Setor />} />
          <Route path="/setor/:surah" element={<SetorRun />} />
          <Route path="/hafalanku" element={<Hafalanku />} />
          <Route path="/main" element={<GameHub />} />
          <Route path="/main/play" element={<GamePlay />} />
          <Route path="/sholat" element={<Sholat />} />
          <Route path="/kiblat" element={<Kiblat />} />
          <Route path="/profil" element={<Profil />} />
          <Route path="/hafal/:surah" element={<HafalTerpandu />} />
          <Route path="/main/lisan" element={<Lisan />} />
          <Route path="/dzikir" element={<Dzikir />} />
          <Route path="/tasbih" element={<Tasbih />} />
          <Route path="/ramadhan" element={<Ramadhan />} />
          <Route path="/dengar" element={<Dengar />} />
          <Route path="/tilawah" element={<Tilawah />} />
          <Route path="/asmaul-husna" element={<AsmaulHusna />} />
          <Route path="/cari" element={<Cari />} />
          <Route path="*" element={<Soon title="Halaman tidak ditemukan" notFound />} />
        </Route>
      </Routes>
      <InstallPrompt />
      <LocationSync />
      <ToastHost />
    </HashRouter>
  );
}
