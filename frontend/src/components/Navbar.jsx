import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import SettingsMenu from './SettingsMenu.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/report', label: 'Report a scam' },
  { to: '/assistant', label: 'ShieldSense AI' },
  { to: '/history', label: 'History' }
];

function UserChip() {
  const { user, signOut, openLogin } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    const d = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', d); return () => document.removeEventListener('mousedown', d);
  }, []);
  if (!user) return <button onClick={openLogin} className="rounded-full border border-emerald-500/50 px-4 py-1.5 text-sm font-medium text-emerald-400 transition hover:bg-emerald-500/10">Sign in</button>;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Account" className="flex items-center gap-2 rounded-full border border-line bg-panel/60 py-1 pl-1 pr-3 text-sm text-slate-200 transition hover:border-emerald-500/50">
        {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full" /> :
          <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-500 text-xs font-bold text-on-accent">{user.name[0].toUpperCase()}</span>}
        <span className="hidden max-w-[7rem] truncate sm:inline">{user.name.split(' ')[0]}</span>
      </button>
      {open && (
        <div className="menu-pop card absolute right-0 top-full z-50 mt-3 w-60 p-3 shadow-2xl">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
          <button onClick={() => { setOpen(false); nav('/profile'); }} className="menu-item mt-2 w-full">👤 My profile</button>
          <button onClick={() => { setOpen(false); nav('/history'); }} className="menu-item w-full">🕘 My scan history</button>
          <button onClick={() => { signOut(); setOpen(false); }} className="menu-item w-full">↪ Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [pill, setPill] = useState({ left: 0, width: 0, visible: false });
  const navRef = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const movePill = (el) => {
    if (!el || !navRef.current) return setPill((p) => ({ ...p, visible: false }));
    const box = navRef.current.getBoundingClientRect(); const r = el.getBoundingClientRect();
    setPill({ left: r.left - box.left, width: r.width, visible: true });
  };
  const moveToActive = () => movePill(navRef.current?.querySelector('a[aria-current="page"]'));
  useLayoutEffect(() => { moveToActive(); window.addEventListener('resize', moveToActive); return () => window.removeEventListener('resize', moveToActive); }, [pathname]);

  return (
    <header className={`nav-glass sticky top-0 z-30 transition-all duration-300 ${scrolled ? 'nav-glass-scrolled' : ''}`}>
      <div className={`mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 transition-all duration-300 ${scrolled ? 'py-2' : 'py-3'}`}>
        <div className="flex items-center gap-3">
          <SettingsMenu />
          <Link to="/" className="group flex items-center gap-2.5 font-bold text-white">
            <span className="relative"><span className="absolute inset-0 rounded-full bg-emerald-400/40 blur-md transition group-hover:bg-emerald-400/70" />
              <img src="/shield.svg" alt="" className="relative h-8 w-8 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" /></span>
            <span className="text-lg tracking-tight">WebShield <span className="nav-gradient-text">AI</span></span>
          </Link>
        </div>

        <nav ref={navRef} className="relative mx-auto hidden items-center gap-1 rounded-full border border-line bg-panel/60 p-1 lg:flex" aria-label="Main" onMouseLeave={moveToActive}>
          <span aria-hidden="true" className="nav-pill absolute top-1 bottom-1 rounded-full" style={{ left: pill.left, width: pill.width, opacity: pill.visible ? 1 : 0 }} />
          {NAV_LINKS.map((n) => (
            <NavLink key={n.to} to={n.to} end onMouseEnter={(e) => movePill(e.currentTarget)}
              className={({ isActive }) => `relative z-10 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${isActive ? 'text-white' : 'text-slate-400 hover:text-white'}`}>{n.label}</NavLink>
          ))}
        </nav>
        <div className="col-start-3 flex items-center justify-end gap-2"><UserChip /></div>
      </div>
      <nav className="nav-scroll flex gap-1.5 overflow-x-auto px-4 pb-2 lg:hidden" aria-label="Pages">
        {NAV_LINKS.map((n) => (
          <NavLink key={n.to} to={n.to} end className={({ isActive }) => `shrink-0 rounded-full border px-3.5 py-1 text-xs font-medium transition ${isActive ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line text-slate-400'}`}>{n.label}</NavLink>
        ))}
      </nav>
      <div className="nav-glow-line" aria-hidden="true" />
    </header>
  );
}
