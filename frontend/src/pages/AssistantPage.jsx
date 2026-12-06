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

/* ---------- history sidebar ---------- */
function Sidebar({ chat, open, onClose }) {
  const [q, setQ] = useState('');
  const [renaming, setRenaming] = useState(null);
  const [draft, setDraft] = useState('');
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
    <>
      {open && <button aria-label="Close history" onClick={onClose} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-80 max-w-[85vw] transform flex-col gap-4 overflow-y-auto bg-panel p-4 transition-transform duration-300 lg:static lg:z-auto lg:w-auto lg:max-w-none lg:translate-x-0 lg:overflow-visible lg:bg-transparent lg:p-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between lg:hidden">
          <p className="font-semibold text-white">Chat history</p>
          <button onClick={onClose} aria-label="Close" className="rounded-full px-2 py-1 text-slate-400 hover:bg-white/5">✕</button>
        </div>

        <div className="card flex min-h-0 flex-1 flex-col p-3 lg:max-h-[calc(100dvh-24rem)] lg:min-h-[16rem] lg:flex-none">
          <button onClick={() => { chat.newChat(); onClose(); }} className="btn-primary w-full !py-2 text-sm">＋ New chat</button>
          <div className="relative mt-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats…" aria-label="Search chats" className="input !py-1.5 pl-8 text-sm" />
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">🔎</span>
          </div>

          <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {groups.length === 0 && <p className="px-1 py-6 text-center text-xs text-slate-500">{q ? 'No chats match your search.' : 'Your conversations will appear here.'}</p>}
            {groups.map(([label, items]) => (
              <div key={label}>
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</p>
                <ul className="space-y-0.5">
                  {items.map((c, i) => {
                    const active = c.id === activeId;
                    return (
                      <li key={c.id} style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }} className="ss-slide-in group relative">
                        {renaming === c.id ? (
                          <input autoFocus value={draft} maxLength={60} onChange={(e) => setDraft(e.target.value)} onBlur={() => commitRename(c.id)}
                            onKeyDown={(e) => { if (e.key === 'Enter') commitRename(c.id); if (e.key === 'Escape') setRenaming(null); }}
                            className="input !py-1.5 text-sm" aria-label="Rename chat" />
                        ) : (
                          <>
                            <button onClick={() => { chat.selectChat(c.id); onClose(); }} aria-current={active ? 'true' : undefined}
                              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 pr-14 text-left text-sm transition ${active ? 'bg-emerald-500/10 text-white ring-1 ring-emerald-500/30' : 'text-slate-300 hover:bg-white/5'}`}>
                              {pendingIds[c.id] ? <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" title="Replying…" /> : <span className="text-xs opacity-60">💬</span>}
                              <span className="truncate">{c.title}</span>
                            </button>
                            <span className={`absolute right-1 top-1/2 flex -translate-y-1/2 gap-0.5 transition focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${active ? 'opacity-100' : 'opacity-0'}`}>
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
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs text-slate-500">
              <span>{saved} saved chat{saved === 1 ? '' : 's'}</span>
              <button onClick={() => { if (window.confirm('Delete all saved chats in this browser?')) chat.clearAll(); }} className="text-slate-400 hover:text-red-300">Clear all</button>
            </div>
          )}
        </div>

        <details className="card p-4">
          <summary className="cursor-pointer select-none text-sm font-semibold text-white">Quick topics</summary>
          <div className="mt-3 space-y-1.5">
            {TOPICS.map(([i, t, qq]) => (
              <button key={t} onClick={() => { chat.send(qq); onClose(); }} disabled={chat.sending} className="menu-item w-full text-left disabled:opacity-50"><span className="menu-ico">{i}</span>{t}</button>
            ))}
          </div>
        </details>

        <div className="card border-red-500/30 bg-red-500/5 p-4 text-sm text-slate-300">
          <p className="font-semibold text-red-300">Lost money to a scam?</p>
          <p className="mt-1">Call <b className="text-white">1930</b> now and report at <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">cybercrime.gov.in</a>. Speed matters.</p>
        </div>
        <p className="px-1 text-xs text-slate-500">ShieldSense can make mistakes. Never share OTPs, PINs or passwords in this chat. Chats are saved only in this browser.</p>
      </aside>
    </>
  );
}

export default function AssistantPage() {
  const chat = useChat();
  const { mode, chats, activeId } = chat;
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const current = chats.find((c) => c.id === activeId);
  const canExport = !!current && hasUser(current);

  useEffect(() => {
    if (!drawer) return undefined;
    const k = (e) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [drawer]);

  return (
    <div className="mx-auto max-w-6xl">
      <ChatStyles />
      <div className="ss-fade-up mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">AI safety assistant</p>
          <h1 className="text-3xl font-bold text-white">ShieldSense</h1>
          <p className="mt-1 text-slate-400">Ask about any scam, message or website, or anything about WebShield itself.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode && <span className="rounded-full border border-line px-3 py-1 text-xs text-slate-400" title={mode === 'ai' ? 'Answers any question using AI' : 'Answers from the built-in safety knowledge base'}>{mode === 'ai' ? '✨ AI mode' : '📚 Knowledge-base mode'}</span>}
          <button onClick={() => setDrawer(true)} className="btn-ghost py-1.5 text-sm lg:hidden">☰ History</button>
          <div className="relative">
            <button onClick={() => setMenu((v) => !v)} disabled={!canExport} aria-haspopup="menu" aria-expanded={menu} className="btn-ghost py-1.5 text-sm disabled:opacity-40">⬇ Export</button>
            {menu && canExport && (
              <>
                <button aria-label="Close menu" onClick={() => setMenu(false)} className="fixed inset-0 z-30 cursor-default" />
                <div role="menu" className="ss-pop card absolute right-0 z-40 mt-2 w-48 overflow-hidden p-1 shadow-xl">
                  <button role="menuitem" onClick={() => { downloadText(current); setMenu(false); }} className="menu-item w-full text-left text-sm">📄 Download as text</button>
                  <button role="menuitem" onClick={() => { printChat(current); setMenu(false); }} className="menu-item w-full text-left text-sm">🖨 Print or save as PDF</button>
                </div>
              </>
            )}
          </div>
          <button onClick={chat.newChat} className="btn-primary py-1.5 text-sm">＋ New chat</button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <Sidebar chat={chat} open={drawer} onClose={() => setDrawer(false)} />

        <section className="card ss-fade-up flex h-[calc(100dvh-13rem)] min-h-[520px] flex-col overflow-hidden p-0" aria-label="Chat with ShieldSense" style={{ animationDelay: '80ms' }}>
          <div className="flex items-center gap-3 border-b border-line bg-gradient-to-r from-emerald-500/10 to-sky-500/5 px-4 py-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-400/15 ring-1 ring-emerald-400/40"><img src="/shield.svg" alt="" className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-white">{current && hasUser(current) ? current.title : 'ShieldSense'}</p>
              <p className="text-xs text-emerald-300"><span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 align-middle" />Online · replies in seconds</p>
            </div>
          </div>
          <div className="min-h-0 flex-1"><ChatView chat={chat} topics={TOPICS.slice(0, 4)} /></div>
        </section>
      </div>
    </div>
  );
}