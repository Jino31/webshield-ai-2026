import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext.jsx';

const PAGES = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/report', label: 'Report a scam', icon: '🚩' },
  { to: '/assistant', label: 'Ask ShieldSense', icon: '💬' },
  { to: '/history', label: 'Scan history', icon: '🕘' },
  { to: '/feedback', label: 'Feedback', icon: '✉️' }
];

function MenuIcon({ open }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d={open ? 'M6 6l12 12' : 'M4 7h16'} /><path d="M4 12h16" style={{ opacity: open ? 0 : 1 }} /><path d={open ? 'M18 6L6 18' : 'M4 17h10'} />
    </svg>
  );
}

// Menu button in the top-left corner: page shortcuts, theme, and a link to Settings.
export default function SettingsMenu() {
  const { settings, updateSetting } = useSettings();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey); document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="true" aria-expanded={open} aria-label="Menu" title="Menu"
        className={`icon-btn nav-icon ${open ? 'border-emerald-500/60 text-emerald-400' : ''}`}><MenuIcon open={open} /></button>

      {open && (
        <div role="menu" aria-label="Menu" className="menu-pop menu-scroll card absolute left-0 top-full z-50 mt-3 w-60 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl p-0 shadow-2xl">
          <span aria-hidden="true" className="absolute -top-1.5 left-4 h-3 w-3 rotate-45 border-l border-t border-line bg-panel" />
          <div className="bg-gradient-to-r from-emerald-500/15 to-sky-500/10 px-3 py-2"><p className="text-sm font-semibold text-white">Menu</p></div>
          <div className="space-y-0.5 p-1.5 lg:hidden">
            {PAGES.map((n) => (
              <NavLink key={n.to} to={n.to} end role="menuitem" className="menu-item"><span className="menu-ico">{n.icon}</span>{n.label}</NavLink>
            ))}
          </div>
          <div className="border-t border-line p-2.5 lg:border-t-0">
            <p className="label !mb-1.5">Theme</p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1" role="radiogroup" aria-label="Theme">
              {[['light', '☀️', 'Light'], ['dark', '🌙', 'Dark'], ['system', '💻', 'Auto']].map(([v, i, l]) => (
                <button key={v} role="radio" aria-checked={settings.theme === v} onClick={() => updateSetting('theme', v)}
                  className={`rounded-lg py-1.5 text-xs transition ${settings.theme === v ? 'bg-emerald-500 text-on-accent font-semibold shadow' : 'text-slate-400 hover:text-white'}`}>{i} {l}</button>
              ))}
            </div>
          </div>
          <Link to="/settings" role="menuitem" className="menu-item m-1.5 mt-0 border border-line"><span className="menu-ico">⚙️</span>Settings</Link>
        </div>
      )}
    </div>
  );
}
