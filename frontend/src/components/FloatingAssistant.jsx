import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ChatView from './ChatView.jsx';
import useChat from '../lib/useChat.js';

function Panel({ onClose, closing, onDone }) {
  const chat = useChat();
  return (
    <section role="dialog" aria-label="ShieldSense chat" onAnimationEnd={() => closing && onDone()} className={`${closing ? 'chat-out' : 'chat-in'} relative flex h-[min(34rem,calc(100vh-8rem))] w-[23rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-emerald-400/20 bg-panel shadow-2xl shadow-black/50 ring-1 ring-white/5`} style={{ transformOrigin: 'bottom right' }}>
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-400/15 blur-3xl" aria-hidden="true" />
      <header className="relative flex items-center gap-3 border-b border-line px-4 py-3.5">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 shadow-lg shadow-emerald-500/30">
          <img src="/shield.svg" alt="" className="h-5 w-5 brightness-0 invert" />
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-panel bg-emerald-400" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-tight text-white">ShieldSense</p>
          <p className="text-[11px] text-slate-400">Safety assistant · replies instantly</p>
        </div>
        <Link to="/assistant" title="Open full page" aria-label="Open full page" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6M20 4l-8 8M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
        </Link>
        <button onClick={onClose} aria-label="Close chat" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div className="relative min-h-0 flex-1"><ChatView chat={chat} compact /></div>
    </section>
  );
}

// Floating "ShieldSense" shield button (bottom-right) that opens a small chat window on any page.
export default function FloatingAssistant() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const box = useRef(null);
  const toggle = (v) => { setOpen(v); if (v) setMounted(true); };
  useEffect(() => toggle(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => e.key === 'Escape' && toggle(false);
    const outside = (e) => { if (box.current && !box.current.contains(e.target)) toggle(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', outside); };
  }, [open]);
  if (pathname.startsWith('/assistant') || pathname.startsWith('/admin')) return null;

  return (
    <div ref={box} className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {mounted && <Panel onClose={() => toggle(false)} closing={!open} onDone={() => setMounted(false)} />}
      <button onClick={() => toggle(!open)} aria-label={open ? 'Close ShieldSense chat' : 'Open ShieldSense chat'} aria-expanded={open}
        className="group relative grid h-[52px] w-[52px] place-items-center rounded-full shadow-lg shadow-emerald-500/25 transition-transform duration-300 hover:scale-105 active:scale-95">
        <span className="fab-orbit absolute inset-0 overflow-hidden rounded-full" aria-hidden="true"><span className="absolute -inset-4" /></span>
        <span className="absolute inset-[2.5px] rounded-full bg-[#0b1a1a]" aria-hidden="true" />
        <span className="relative grid h-6 w-6 place-items-center">
          <svg viewBox="0 0 24 24" className={`absolute h-5 w-5 text-emerald-300 transition-all duration-300 ${open ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0'}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          <svg viewBox="0 0 24 24" className={`absolute h-6 w-6 transition-all duration-300 ${open ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100'}`} fill="none" aria-hidden="true">
            <defs><linearGradient id="fabg" x1="4" y1="3" x2="20" y2="21"><stop stopColor="#6ee7b7" /><stop offset="1" stopColor="#38bdf8" /></linearGradient></defs>
            <path d="M12 2.5l7.5 2.8v5.6c0 4.6-3.1 8.4-7.5 9.6-4.4-1.2-7.5-5-7.5-9.6V5.3L12 2.5z" fill="url(#fabg)" />
            <path d="M9 11.8l2.2 2.2 3.9-4.2" stroke="#06231f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        {!open && <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-[#0b1a1a] bg-emerald-400" aria-hidden="true" />}
        {!open && <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 opacity-0 shadow-lg transition group-hover:opacity-100 sm:block">Ask ShieldSense</span>}
      </button>
    </div>
  );
}