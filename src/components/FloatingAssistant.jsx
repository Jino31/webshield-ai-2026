import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ChatView from './ChatView.jsx';
import useChat from '../lib/useChat.js';

function Panel({ onClose }) {
  const chat = useChat();
  return (
    <section role="dialog" aria-label="ShieldSense chat" className="menu-pop card flex h-[min(32rem,calc(100vh-8rem))] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl p-0 shadow-2xl" style={{ transformOrigin: 'bottom right' }}>
      <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-500/20 to-sky-500/10 px-4 py-3">
        <div className="flex items-center gap-2.5"><img src="/shield.svg" alt="" className="h-7 w-7" /><div><p className="text-sm font-semibold text-white">ShieldSense</p><p className="text-[11px] text-emerald-300">● Online · safety assistant</p></div></div>
        <div className="flex items-center gap-1 text-slate-400">
          <Link to="/assistant" className="rounded-lg px-2 py-1 text-xs hover:bg-white/10 hover:text-white" title="Open full page">Expand ↗</Link>
          <button onClick={onClose} aria-label="Close chat" className="rounded-lg px-2 py-1 hover:bg-white/10 hover:text-white">✕</button>
        </div>
      </header>
      <div className="min-h-0 flex-1"><ChatView chat={chat} compact /></div>
    </section>
  );
}

// Floating "ShieldSense" shield button (bottom-right) that opens a small chat window on any page.
export default function FloatingAssistant() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [open]);
  if (pathname.startsWith('/assistant') || pathname.startsWith('/admin')) return null;

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && <Panel onClose={() => setOpen(false)} />}
      <button onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close ShieldSense chat' : 'Open ShieldSense chat'} aria-expanded={open}
        className="fab group relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 shadow-xl shadow-emerald-500/30 transition hover:scale-105">
        {!open && <span className="fab-ring absolute inset-0 rounded-full" aria-hidden="true" />}
        {open ? <span className="text-xl font-bold text-slate-900">✕</span> : <img src="/shield.svg" alt="" className="relative h-7 w-7 brightness-0 invert" />}
        {!open && <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 shadow group-hover:block">Ask ShieldSense</span>}
      </button>
    </div>
  );
}
