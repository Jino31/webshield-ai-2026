import { useEffect, useMemo, useState } from 'react';
import ChatView, { ChatStyles } from '../components/ChatView.jsx';
import useChat from '../lib/useChat.js';

const TOPICS = [
  ['🔍', 'Check a link', 'Is sbi-kyc-update.in safe?'],
  ['📩', 'Suspicious SMS', 'I got an SMS saying my KYC expired. Is it a scam?'],
  ['💸', 'Lost money', 'I paid on a fake website. What should I do now?'],
  ['🔑', 'OTP and UPI', 'Is it safe to enter my UPI PIN to receive money?'],
  ['🧩', 'How it works', 'How does WebShield scan a link?'],
  ['👤', 'Account help', 'Do I need to sign in to use WebShield?']
];

const hasUser = (c) => c.messages.some((m) => m.role === 'user');
const DAY = 86400000;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
function group(list) {
  const t0 = startOfToday();
  const g = [['Today', []], ['Yesterday', []], ['Previous 7 days', []], ['Older', []]];
  list.forEach((c) => { const t = c.updatedAt; g[t >= t0 ? 0 : t >= t0 - DAY ? 1 : t >= t0 - 7 * DAY ? 2 : 3][1].push(c); });
  return g.filter((x) => x[1].length);
}

/* ---------- export ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lines = (c) => c.messages.filter((m) => !m.isGreeting);
const safeName = (c) => `shieldsense-${String(c.title).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'chat'}`;
function downloadText(c) {
  const body = `ShieldSense chat: ${c.title}\n${new Date(c.updatedAt).toLocaleString()}\n\n${lines(c).map((m) => `${m.role === 'user' ? 'You' : 'ShieldSense'}: ${m.text}`).join('\n\n')}\n`;
  const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `${safeName(c)}.txt`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function printChat(c) {
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(c.title)}</title>
<style>body{font:14px/1.6 system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 16px;color:#111}h1{font-size:20px}small{color:#666}
.m{margin:14px 0;padding:10px 14px;border-radius:12px;white-space:pre-wrap}.u{background:#d1fae5}.a{background:#f1f5f9}b{display:block;font-size:12px;color:#555;margin-bottom:2px}</style>
<h1>ShieldSense chat: ${esc(c.title)}</h1><small>${esc(new Date(c.updatedAt).toLocaleString())}</small>
${lines(c).map((m) => `<div class="m ${m.role === 'user' ? 'u' : 'a'}"><b>${m.role === 'user' ? 'You' : 'ShieldSense'}</b>${esc(m.text)}</div>`).join('')}
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>`;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const Chevron = ({ open }) => (
  <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
);

/* ---------- sidebar content ---------- */
function SidebarBody({ chat, onNavigate }) {
  const [q, setQ] = useState('');
  const [renaming, setRenaming] = useState(null);
  const [draft, setDraft] = useState('');
  const [topicsOpen, setTopicsOpen] = useState(false);
  const { chats, activeId, pendingIds } = chat;

  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...chats]
      .filter((c) => hasUser(c) || c.id === activeId)
      .filter((c) => !s || c.title.toLowerCase().includes(s) || c.messages.some((m) => String(m.text).toLowerCase().includes(s)))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [chats, q, activeId]);
  const groups = useMemo(() => group(visible), [visible]);
  const saved = chats.filter(hasUser).length;

  const commitRename = (id) => { if (draft.trim()) chat.renameChat(id, draft); setRenaming(null); };
  const del = (c) => { if (window.confirm(`Delete "${c.title}"?`)) chat.deleteChat(c.id); };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 px-4 pb-3 pt-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-400/25 to-sky-400/15 ring-1 ring-emerald-400/40"><img src="/shield.svg" alt="" className="h-5 w-5" /></span>
        <div className="min-w-0"><p className="truncate font-bold leading-tight text-white">ShieldSense</p><p className="text-[11px] font-medium text-emerald-400">AI safety assistant</p></div>
      </div>

      <div className="px-3">
        <button onClick={() => { chat.newChat(); onNavigate(); }} className="btn-primary w-full !py-2 text-sm">＋ New chat</button>
      </div>
      <div className="relative px-3 pt-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats…" aria-label="Search chats" className="input !py-1.5 pl-8 text-sm" />
        <span className="pointer-events-none absolute left-6 top-1/2 mt-1.5 -translate-y-1/2 text-xs text-slate-500">🔎</span>
      </div>

      <div className="ss-noscroll mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto px-2 pb-2">
        {groups.length === 0 && <p className="px-3 py-8 text-center text-xs text-slate-500">{q ? 'No chats match your search.' : 'Your conversations will appear here.'}</p>}
        {groups.map(([label, items]) => (
          <div key={label}>
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</p>
            <ul className="space-y-0.5">
              {items.map((c) => {
                const active = c.id === activeId;
                return (
                  <li key={c.id} className="group relative">
                    {renaming === c.id ? (
                      <input autoFocus value={draft} maxLength={60} onChange={(e) => setDraft(e.target.value)} onBlur={() => commitRename(c.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter') commitRename(c.id); if (e.key === 'Escape') setRenaming(null); }}
                        className="input !py-1.5 text-sm" aria-label="Rename chat" />
                    ) : (
                      <>
                        <button onClick={() => { chat.selectChat(c.id); onNavigate(); }} aria-current={active ? 'true' : undefined}
                          className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 pr-14 text-left text-sm transition-colors duration-200 ${active ? 'bg-emerald-500/10 text-white ring-1 ring-emerald-500/30' : 'text-slate-300 hover:bg-white/5'}`}>
                          {pendingIds[c.id] ? <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" title="Replying…" /> : <span className="text-xs opacity-60">💬</span>}
                          <span className="truncate">{c.title}</span>
                        </button>
                        <span className={`absolute right-1 top-1/2 flex -translate-y-1/2 gap-0.5 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${active ? 'opacity-100' : 'opacity-0'}`}>
                          <button onClick={() => { setRenaming(c.id); setDraft(c.title); }} aria-label="Rename chat" className="rounded-md px-1.5 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white">✎</button>
                          <button onClick={() => del(c)} aria-label="Delete chat" className="rounded-md px-1.5 py-1 text-xs text-slate-400 hover:bg-red-500/15 hover:text-red-300">🗑</button>
                        </span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {saved > 0 && (
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-slate-500">
          <span>{saved} saved chat{saved === 1 ? '' : 's'}</span>
          <button onClick={() => { if (window.confirm('Delete all saved chats in this browser?')) chat.clearAll(); }} className="text-slate-400 transition-colors hover:text-red-300">Clear all</button>
        </div>
      )}

      <div className="border-t border-line">
        <button onClick={() => setTopicsOpen((v) => !v)} aria-expanded={topicsOpen} className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.03]">
          Quick topics <Chevron open={topicsOpen} />
        </button>
        <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${topicsOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="overflow-hidden">
            <div className="space-y-1 px-3 pb-3">
              {TOPICS.map(([i, t, qq]) => (
                <button key={t} tabIndex={topicsOpen ? 0 : -1} onClick={() => { chat.send(qq); onNavigate(); }} disabled={chat.sending} className="menu-item w-full text-left disabled:opacity-50"><span className="menu-ico">{i}</span>{t}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t border-line p-3">
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs text-slate-300">
          <p className="font-semibold text-red-300">Lost money to a scam?</p>
          <p className="mt-0.5">Call <b className="text-white">1930</b> and report at <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">cybercrime.gov.in</a>.</p>
        </div>
        <p className="px-1 text-[10px] leading-relaxed text-slate-500">ShieldSense can make mistakes. Never share OTPs, PINs or passwords. Chats are saved only in this browser.</p>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
export default function AssistantPage() {
  const chat = useChat();
  const { mode, chats, activeId } = chat;
  const [drawer, setDrawer] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(() => { try { return localStorage.getItem('ws:ss:menu') !== '0'; } catch { return true; } });
  const current = chats.find((c) => c.id === activeId);
  const canExport = !!current && hasUser(current);

  const toggleMenu = () => {
    if (!window.matchMedia('(min-width:1024px)').matches) { setDrawer((v) => !v); return; } // phones: slide-in drawer
    setMenuOpen((v) => { const n = !v; try { localStorage.setItem('ws:ss:menu', n ? '1' : '0'); } catch { /* ignore */ } return n; });
  };

  useEffect(() => {
    if (!drawer) return undefined;
    const k = (e) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [drawer]);

  const sub = mode === 'ai' ? '✨ AI mode' : mode ? '📚 Knowledge-base mode' : 'Online';

  return (
    <div className="mx-auto max-w-6xl">
      <ChatStyles />
      <div className="card relative flex h-[calc(100dvh-8rem)] min-h-[560px] overflow-hidden p-0">
        {/* phone drawer backdrop */}
        <div onClick={() => setDrawer(false)} aria-hidden="true"
          className={`absolute inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${drawer ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />

        {/* sidebar: slides in on phones, collapses smoothly on desktop */}
        <aside
          aria-label="Chat history"
          className={[
            'absolute inset-y-0 left-0 z-40 w-72 max-w-[85%] overflow-hidden border-r border-line bg-panel',
            'transition-[transform,visibility] duration-300 ease-[cubic-bezier(.4,0,.2,1)]',
            drawer ? 'translate-x-0' : '-translate-x-full max-lg:invisible',
            'lg:static lg:z-auto lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:bg-transparent lg:transition-[width,visibility,border-color]',
            menuOpen ? 'lg:visible lg:w-72' : 'lg:invisible lg:w-0 lg:border-transparent'
          ].join(' ')}
        >
          <div className={`h-full w-72 max-w-full transition-opacity duration-300 lg:max-w-none ${menuOpen ? 'lg:opacity-100' : 'lg:opacity-0'}`}>
            <SidebarBody chat={chat} onNavigate={() => setDrawer(false)} />
          </div>
        </aside>

        {/* chat */}
        <section className="flex min-w-0 flex-1 flex-col" aria-label="Chat with ShieldSense">
          <header className="flex items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
            <button onClick={toggleMenu} aria-label={menuOpen ? 'Hide menu' : 'Show menu'} aria-expanded={menuOpen} title={menuOpen ? 'Hide menu' : 'Show menu'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-300 transition-colors duration-200 hover:bg-white/10 hover:text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></svg>
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-white">{current && hasUser(current) ? current.title : 'ShieldSense'}</p>
              <p className="truncate text-xs text-emerald-300"><span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 align-middle" />{sub}</p>
            </div>
            <div className="relative">
              <button onClick={() => setExportOpen((v) => !v)} disabled={!canExport} aria-haspopup="menu" aria-expanded={exportOpen} aria-label="Export chat" title="Export chat"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-300 transition-colors duration-200 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
              </button>
              {exportOpen && canExport && (
                <>
                  <button aria-label="Close menu" onClick={() => setExportOpen(false)} className="fixed inset-0 z-30 cursor-default" />
                  <div role="menu" className="ss-pop card absolute right-0 z-40 mt-2 w-52 overflow-hidden p-1 shadow-xl">
                    <button role="menuitem" onClick={() => { downloadText(current); setExportOpen(false); }} className="menu-item w-full text-left text-sm">📄 Download as text</button>
                    <button role="menuitem" onClick={() => { printChat(current); setExportOpen(false); }} className="menu-item w-full text-left text-sm">🖨 Print or save as PDF</button>
                  </div>
                </>
              )}
            </div>
            <button onClick={chat.newChat} aria-label="New chat" title="New chat" className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500 text-lg font-semibold text-on-accent transition hover:bg-emerald-400 active:scale-95">＋</button>
          </header>
          <div className="min-h-0 flex-1"><ChatView chat={chat} topics={TOPICS.slice(0, 4)} /></div>
        </section>
      </div>
    </div>
  );
}