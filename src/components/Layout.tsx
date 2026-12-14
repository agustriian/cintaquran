import { NavLink, Outlet, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { streakOf, useStore, dayKey } from '../lib/store';

const MicWhite = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
  </svg>
);

export const LogoMark = ({ size = 34 }: { size?: number }) => (
  <span className="rounded-xl bg-coral flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
    <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z" />
      <path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z" />
    </svg>
  </span>
);

const TABS = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/quran', label: "Al-Qur'an", icon: 'quran' },
  { to: '/setor', label: 'Setor', icon: 'mic', center: true },
  { to: '/hafalanku', label: 'Hafalanku', icon: 'trophy' },
  { to: '/profil', label: 'Profil', icon: 'user' },
];

const SIDE = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/quran', label: "Al-Qur'an", icon: 'quran' },
  { to: '/setor', label: 'Setor Hafalan', icon: 'mic' },
  { to: '/hafalanku', label: 'Hafalanku', icon: 'trophy' },
  { to: '/main', label: 'Main', icon: 'game' },
  { to: '/dzikir', label: 'Dzikir & Doa', icon: 'tasbih' },
  { to: '/ramadhan', label: 'Ramadhan', icon: 'moon' },
  { to: '/sholat', label: 'Jadwal Sholat', icon: 'mosque' },
  { to: '/kiblat', label: 'Kiblat', icon: 'compass' },
  { to: '/profil', label: 'Profil', icon: 'user' },
];

export default function Layout() {
  const loc = useLocation();
  const hideBottom = loc.pathname.startsWith('/main/play') || /^\/quran\/\d+/.test(loc.pathname) || loc.pathname.startsWith('/setor/') || loc.pathname.startsWith('/hafal/') || loc.pathname.startsWith('/main/lisan') || loc.pathname.startsWith('/mushaf');
  const state = useStore((s) => s);
  const streak = streakOf(state);
  const today = state.days[dayKey()]?.ayat ?? 0;
  const target = state.profile.dailyTarget;

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden md:flex md:flex-col md:w-60 lg:w-64 shrink-0 bg-card border-r border-line px-3 py-5 gap-5 md:sticky md:top-0 md:h-screen md:overflow-y-auto">
        <div className="flex items-center gap-2.5 px-2">
          <LogoMark />
          <span className="font-display text-xl font-bold">
            Cinta<span className="text-teal">Quran</span>
          </span>
        </div>
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
          {SIDE.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                'flex items-center gap-3 min-h-[46px] px-3 rounded-2xl text-sm font-bold transition ' +
                (isActive ? 'bg-coral-soft text-ink' : 'text-muted hover:bg-bg')
              }
            >
              <Icon name={t.icon} size={28} />
              {t.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto rounded-3xl bg-teal-soft p-4">
          <p className="kicker text-teal">Target hari ini</p>
          <p className="font-display text-xl font-bold mt-0.5">
            {Math.min(today, target)} / {target} ayat
          </p>
          <div className="h-2.5 rounded-full bg-card mt-2 overflow-hidden">
            <div className="h-full bg-teal rounded-full" style={{ width: `${Math.min(100, (today / target) * 100)}%` }} />
          </div>
          <p className="text-xs font-extrabold mt-2 flex items-center gap-1">
            <Icon name="flame" size={16} />
            {streak} hari beruntun
          </p>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <Outlet />
      </main>

      {!hideBottom && (
        <nav
          aria-label="Navigasi utama"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[76px] pb-[env(safe-area-inset-bottom)] bg-card border-t border-line rounded-t-3xl shadow-[0_-6px_20px_rgb(15_82_87/0.06)] grid grid-cols-5 items-center"
        >
          {TABS.map((t) =>
            t.center ? (
              <NavLink key={t.to} to={t.to} aria-label="Setor hafalan" className="justify-self-center -mt-7 w-[60px] h-[60px] rounded-full bg-coral border-[5px] border-card shadow-coral flex items-center justify-center">
                <MicWhite />
              </NavLink>
            ) : (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) => 'justify-self-center flex flex-col items-center gap-0.5 p-1 text-[11px] ' + (isActive ? 'text-teal font-extrabold' : 'text-muted font-semibold')}
              >
                {({ isActive }) => (
                  <>
                    <Icon name={t.icon} size={24} />
                    {t.label}
                    <span className={'w-1.5 h-1.5 rounded-full ' + (isActive ? 'bg-coral' : 'bg-transparent')} />
                  </>
                )}
              </NavLink>
            ),
          )}
        </nav>
      )}
    </div>
  );
}
