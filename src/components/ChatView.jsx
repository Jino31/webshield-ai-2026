import { useEffect, useRef, useState } from 'react';

const openReport = (html) => {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

function Avatar() {
  return <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-400/30 to-sky-400/20 ring-1 ring-emerald-400/40"><img src="/shield.svg" alt="" className="h-5 w-5" /></span>;
}

function Bubble({ m }) {
  const [copied, setCopied] = useState(false);
  const mine = m.role === 'user';
  const copy = async () => { try { await navigator.clipboard.writeText(m.text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };
  return (
    <div className={`flex gap-2.5 ${mine ? 'justify-end' : 'justify-start'}`}>
      {!mine && <Avatar />}
      <div className={`group relative max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
        mine ? 'rounded-br-md bg-emerald-500 text-on-accent' : m.error ? 'rounded-bl-md bg-red-500/10 text-red-300' : 'rounded-bl-md border border-line bg-ink text-slate-200'}`}>
        {m.text}
        {m.reportHtml && <button onClick={() => openReport(m.reportHtml)} className="mt-3 block rounded-lg border border-line px-3 py-1.5 text-xs text-emerald-300 hover:bg-white/5">Open full scan report ↗</button>}
        {!mine && !m.error && <button onClick={copy} className="absolute -bottom-2 right-2 hidden rounded-full border border-line bg-panel px-2 py-0.5 text-[10px] text-slate-400 hover:text-white group-hover:block">{copied ? 'Copied' : 'Copy'}</button>}
      </div>
    </div>
  );
}

const SUGGEST = ['What is WebShield AI?', 'Is sbi-kyc-update.in safe?', 'I got a KYC SMS. Is it a scam?', 'I paid on a fake site. What now?', 'What does "Not verified" mean?'];

// Presentational chat: message list + input. State comes from useChat().
export default function ChatView({ chat, compact = false }) {
  const { messages, sending, send, scan, clearScan } = chat;
  const [input, setInput] = useState('');
  const list = useRef(null);
  useEffect(() => { const el = list.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }, [messages, sending]);
  const submit = (e) => { e.preventDefault(); if (!input.trim()) return; send(input); setInput(''); };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {scan && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
          <span className="truncate text-slate-300">Discussing: <b className="text-white">{scan.url}</b> · {scan.verdict}</span>
          <button onClick={clearScan} className="shrink-0 text-slate-400 hover:text-white">Clear</button>
        </div>
      )}
      <div ref={list} className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((m, i) => <Bubble key={i} m={m} />)}
        {sending && (
          <div className="flex gap-2.5"><Avatar /><div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-line bg-ink px-4 py-3" aria-label="ShieldSense is typing">
            {[0, 1, 2].map((d) => <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-emerald-400" style={{ animationDelay: `${d * 0.15}s` }} />)}</div></div>
        )}
        {messages.length <= 1 && !sending && (
          <div className="flex flex-wrap gap-2 pt-1">
            {(compact ? SUGGEST.slice(0, 3) : SUGGEST).map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-line px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500 hover:text-emerald-300">{s}</button>)}
          </div>
        )}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
        <input className="input flex-1" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything or paste a link…" maxLength={2000} disabled={sending} aria-label="Message" />
        <button className="btn-primary px-4" disabled={sending || !input.trim()} aria-label="Send">➤</button>
      </form>
    </div>
  );
}
