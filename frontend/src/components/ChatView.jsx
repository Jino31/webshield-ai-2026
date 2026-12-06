import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

/* ---------- shared animations (respect "reduce motion") ---------- */
export const ChatStyles = () => (
  <style>{`
@keyframes ss-fade-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes ss-pop{from{opacity:0;transform:translateY(6px) scale(.98)}to{opacity:1;transform:none}}
@keyframes ss-glow{0%,100%{opacity:.35;transform:scale(1)}50%{opacity:.8;transform:scale(1.4)}}
@keyframes ss-caret{50%{opacity:0}}
@keyframes ss-slide-in{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
@keyframes ss-pulse-ring{0%{box-shadow:0 0 0 0 rgba(248,113,113,.5)}100%{box-shadow:0 0 0 12px rgba(248,113,113,0)}}
@keyframes ss-switch{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.ss-switch{animation:ss-switch .3s cubic-bezier(.2,.7,.2,1) both}
.ss-fade-up{animation:ss-fade-up .5s cubic-bezier(.2,.7,.2,1) both}
.ss-pop{animation:ss-pop .28s ease-out both}
.ss-slide-in{animation:ss-slide-in .3s ease-out both}
.ss-glow{background:radial-gradient(circle,rgba(52,211,153,.55),transparent 65%);animation:ss-glow 3.2s ease-in-out infinite}
.ss-caret{display:inline-block;width:.45ch;margin-left:1px;border-right:2px solid #34d399;animation:ss-caret 1s steps(1) infinite}
.ss-rec{animation:ss-pulse-ring 1.2s ease-out infinite}
.ss-noscroll{scrollbar-width:none;-ms-overflow-style:none}
.ss-noscroll::-webkit-scrollbar{display:none;width:0;height:0}
@media (prefers-reduced-motion:reduce){.ss-switch,.ss-fade-up,.ss-pop,.ss-slide-in,.ss-glow,.ss-caret,.ss-rec{animation:none!important}}
`}</style>
);

/* ---------- helpers ---------- */
const txt = (v) => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  try { return JSON.stringify(v); } catch { return ''; }
};
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const revealed = new Set(); // message ids whose typing animation already ran

const SUGGEST = ['What is WebShield AI?', 'Is sbi-kyc-update.in safe?', 'I got a KYC SMS. Is it a scam?', 'I paid on a fake site. What now?', 'What does "Not verified" mean?'];
const DEFAULT_TOPICS = [
  ['🔍', 'Check a link', 'Is sbi-kyc-update.in safe?'],
  ['📩', 'Suspicious SMS', 'I got an SMS saying my KYC expired. Is it a scam?'],
  ['💸', 'Lost money', 'I paid on a fake website. What should I do now?'],
  ['🔑', 'OTP and UPI', 'Is it safe to enter my UPI PIN to receive money?']
];

const isEmergency = (t) => {
  const s = String(t || '');
  return /(scammed|cheated|defrauded|got hacked|account (was )?(hacked|compromised))/i.test(s)
    || (/(paid|sent|transferred|lost|deducted|debited)/i.test(s) && /(money|₹|\brs\b\.?|rupees|upi|amount|account)/i.test(s))
    || (/(paid|sent|transferred)/i.test(s) && /(fake|scam|fraud)/i.test(s));
};

function followUps(messages) {
  const last = [...messages].reverse().find((m) => m.role === 'assistant' && !m.error && !m.isGreeting);
  if (!last) return [];
  const t = txt(last.text).toLowerCase();
  const out = [];
  if (last.scanCard) out.push('Why did it get this score?', 'What should I do now?');
  if (/otp|pin|password|cvv/.test(t)) out.push('What should I never share?');
  if (/1930|cybercrime|complaint|report/.test(t)) out.push('How do I file a complaint?');
  if (/phish|scam|fake|suspicious|fraud/.test(t)) out.push('What are the warning signs?');
  out.push('Explain in simple words', 'Give me a safety checklist');
  return [...new Set(out)].slice(0, 3);
}

/* ---------- tiny safe markdown: **bold**, `code`, lists. Links are NOT clickable (this is a scam-safety app) ---------- */
const safeHref = (u) => { try { const h = new URL(u); return /(^|\.)gov\.in$/i.test(h.hostname) ? h.href : null; } catch { return null; } };
function Inline({ text }) {
  const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]])/g;
  const out = []; let last = 0; let i = 0; let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={i++} className="font-semibold text-white">{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={i++} className="rounded bg-white/10 px-1 font-mono text-[12px]">{tok.slice(1, -1)}</code>);
    else {
      const href = safeHref(tok);
      out.push(href
        ? <a key={i++} href={href} target="_blank" rel="noreferrer noopener" className="break-all text-emerald-400 underline">{tok}</a>
        : <span key={i++} title="Links are not clickable here, for your safety" className="break-all rounded bg-white/5 px-1 font-mono text-[12px] text-amber-200">{tok}</span>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

function RichText({ text }) {
  const blocks = []; let list = null;
  const flush = () => { if (list) { blocks.push(list); list = null; } };
  String(text ?? '').split('\n').forEach((ln) => {
    const li = ln.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/);
    if (li) {
      const ordered = !!li[1];
      if (!list || list.ordered !== ordered) { flush(); list = { type: 'list', ordered, items: [] }; }
      list.items.push(li[2]); return;
    }
    flush();
    if (!ln.trim()) { blocks.push({ type: 'gap' }); return; }
    const h = ln.match(/^#{1,4}\s+(.*)$/);
    blocks.push(h ? { type: 'h', text: h[1] } : { type: 'p', text: ln });
  });
  flush();
  return (
    <div className="space-y-1.5 break-words">
      {blocks.map((b, i) => {
        if (b.type === 'gap') return <div key={i} className="h-1" />;
        if (b.type === 'h') return <p key={i} className="font-semibold text-white"><Inline text={b.text} /></p>;
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return <Tag key={i} className={`space-y-1 pl-5 ${b.ordered ? 'list-decimal' : 'list-disc'} marker:text-emerald-400`}>{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</Tag>;
        }
        return <p key={i}><Inline text={b.text} /></p>;
      })}
    </div>
  );
}

/* typing reveal for fresh replies */
function Reveal({ text, id, onDone }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    revealed.add(id);
    if (reduced() || !text) { setN(text.length); onDone?.(); return undefined; }
    let i = 0; const step = Math.max(2, Math.ceil(text.length / 110));
    const t = setInterval(() => { i = Math.min(text.length, i + step); setN(i); if (i >= text.length) { clearInterval(t); onDone?.(); } }, 22);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return <><RichText text={text.slice(0, n)} />{n < text.length && <span className="ss-caret" aria-hidden="true">&nbsp;</span>}</>;
}

const openReport = (html) => {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

function Avatar() {
  return <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-400/30 to-sky-400/20 ring-1 ring-emerald-400/40"><img src="/shield.svg" alt="" className="h-5 w-5" /></span>;
}

function ScanCard({ card }) {
  const l = txt(card.verdict).toLowerCase();
  const tone = l.includes('danger') ? { b: 'border-red-500/30', t: 'bg-red-500/15 text-red-400', bar: '#f87171' }
    : l.includes('suspic') ? { b: 'border-amber-500/30', t: 'bg-amber-500/15 text-amber-400', bar: '#fbbf24' }
    : l.includes('safe') ? { b: 'border-emerald-500/30', t: 'bg-emerald-500/15 text-emerald-400', bar: '#34d399' }
    : { b: 'border-line', t: 'bg-slate-500/15 text-slate-300', bar: '#94a3b8' };
  const pct = Math.max(0, Math.min(100, Number(card.score) || 0));
  return (
    <div className={`mt-3 rounded-xl border bg-white/[0.02] p-3 ${tone.b}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.t}`}>{txt(card.verdict) || 'Scanned'}</span>
        {card.score != null && <span className="text-xs text-slate-400">Risk score <b className="text-white">{pct}</b>/100</span>}
      </div>
      {card.score != null && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-all duration-1000" style={{ width: `${pct}%`, background: tone.bar }} /></div>}
      {card.url && <p className="mt-2 truncate font-mono text-xs text-slate-300" title={card.url}>{card.url}</p>}
      {Array.isArray(card.factors) && card.factors.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-slate-400">{card.factors.map((f, i) => <li key={i} className="flex gap-1.5"><span className="text-slate-600">•</span>{txt(f)}</li>)}</ul>
      )}
    </div>
  );
}

function Bubble({ m, canRegen, onRegen }) {
  const mine = m.role === 'user';
  const text = txt(m.text);
  const [fresh] = useState(() => !!m.ts && Date.now() - m.ts < 2500);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState(() => (!mine && m.animate && !revealed.has(m.id) ? 'anim' : 'static'));
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };
  const title = m.ts ? new Date(m.ts).toLocaleString() : undefined;

  return (
    <div className={`${fresh ? 'ss-pop ' : ''}flex gap-2.5 ${mine ? 'justify-end' : 'justify-start'}`}>
      {!mine && <Avatar />}
      <div className="min-w-0 max-w-[85%]">
        <div
          title={title}
          onClick={mode === 'anim' ? () => setMode('static') : undefined}
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
            mine ? 'rounded-br-md bg-emerald-500 text-on-accent' : m.error ? 'rounded-bl-md bg-red-500/10 text-red-300' : 'rounded-bl-md border border-line bg-ink text-slate-200'}`}
        >
          {mine || m.error
            ? <span className="whitespace-pre-wrap break-words">{text}</span>
            : mode === 'anim' ? <Reveal text={text} id={m.id} onDone={() => setMode('static')} /> : <RichText text={text} />}
          {!mine && m.scanCard && mode === 'static' && <ScanCard card={m.scanCard} />}
          {!mine && m.reportHtml && mode === 'static' && <button onClick={() => openReport(m.reportHtml)} className="mt-3 block rounded-lg border border-line px-3 py-1.5 text-xs text-emerald-300 hover:bg-white/5">Open full scan report ↗</button>}
        </div>
        {!mine && !m.error && mode === 'static' && (
          <div className="mt-1 flex items-center gap-1 pl-1 text-[11px] text-slate-500">
            <button onClick={copy} className="rounded-md px-1.5 py-0.5 hover:bg-white/5 hover:text-slate-200">{copied ? '✓ Copied' : 'Copy'}</button>
            {canRegen && <button onClick={onRegen} className="rounded-md px-1.5 py-0.5 hover:bg-white/5 hover:text-slate-200">↻ Regenerate</button>}
            {m.source && <span className="ml-1 rounded-full border border-line px-2 py-px">{m.source === 'ai' ? '✨ AI' : '📚 Knowledge base'}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- main view ---------- */
export default function ChatView({ chat, compact = false, topics }) {
  const { messages, sending, send, scan, clearScan, stop, regenerate, activeId } = chat;
  const [input, setInput] = useState('');
  const [dismissed, setDismissed] = useState(() => new Set());
  const [atBottom, setAtBottom] = useState(true);
  const [listening, setListening] = useState(false);
  const list = useRef(null);
  const inner = useRef(null);
  const stick = useRef(true);
  const inputRef = useRef(null);
  const recRef = useRef(null);

  const hasUser = messages.some((m) => m.role === 'user');
  const hero = !compact && !hasUser && !sending;
  const shown = hero ? messages.filter((m) => !m.isGreeting) : messages;
  const topicList = topics && topics.length ? topics : DEFAULT_TOPICS;
  const emergency = useMemo(() => !compact && messages.some((m) => m.role === 'user' && isEmergency(m.text)), [messages, compact]);
  const fu = useMemo(() => (!compact && !sending && hasUser ? followUps(messages) : []), [messages, sending, compact, hasUser]);
  const lastAssistantIdx = (() => { let k = -1; shown.forEach((m, i) => { if (m.role === 'assistant' && !m.error && !m.isGreeting) k = i; }); return k; })();
  const hasLink = /https?:\/\/\S+|\b[\w-]+(\.[\w-]+)*\.(com|in|net|org|xyz|top|co|info|site|online|app|shop|live|club)\b/i.test(input);
  const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  const toBottom = useCallback((smooth = false) => { const el = list.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); }, []);
  const onScroll = () => { const el = list.current; if (!el) return; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80; stick.current = near; setAtBottom(near); };

  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { if (stick.current) toBottom(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [toBottom, activeId]);
  useLayoutEffect(() => { stick.current = true; toBottom(); }, [activeId, toBottom]);
  useEffect(() => { if (messages[messages.length - 1]?.role === 'user') { stick.current = true; toBottom(true); } }, [messages, toBottom]);

  useEffect(() => { // grow the textarea with the text
    const el = inputRef.current;
    if (!el || compact) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input, compact]);
  useEffect(() => { // focus on desktop only, so phones do not pop the keyboard
    if (!compact && window.matchMedia?.('(min-width:1024px)').matches) inputRef.current?.focus();
  }, [activeId, compact]);
  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* ignore */ } }, []);

  const submit = (e) => { e?.preventDefault(); const t = input.trim(); if (!t || sending) return; send(t); setInput(''); };
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); };

  const toggleMic = () => {
    if (!SR) return;
    if (listening) { try { recRef.current?.stop(); } catch { /* ignore */ } return; }
    const r = new SR(); r.lang = 'en-IN'; r.interimResults = true; r.continuous = false;
    const base = input.trim() ? `${input.trim()} ` : '';
    r.onresult = (e) => { let t = ''; for (const res of e.results) t += res[0].transcript; setInput(base + t); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recRef.current = r; setListening(true);
    try { r.start(); } catch { setListening(false); }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <ChatStyles />
      {scan && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
          <span className="truncate text-slate-300">Discussing: <b className="text-white">{txt(scan.url)}</b> · {txt(scan.verdict)}</span>
          <button onClick={clearScan} className="shrink-0 text-slate-400 hover:text-white">Clear</button>
        </div>
      )}

      <div ref={list} onScroll={onScroll} className="ss-noscroll flex flex-1 flex-col overflow-y-auto p-4">
        <div key={activeId || 'chat'} ref={inner} className={`ss-switch mx-auto w-full space-y-4 ${compact ? '' : 'max-w-3xl'} ${hero ? 'my-auto' : ''}`}>
          {hero && (
            <div className="ss-fade-up mx-auto flex max-w-2xl flex-col items-center text-center">
              <div className="relative grid h-16 w-16 place-items-center">
                <span className="ss-glow absolute inset-0 rounded-full" />
                <span className="relative grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-emerald-400/25 to-sky-400/15 ring-1 ring-emerald-400/50"><img src="/shield.svg" alt="" className="h-7 w-7" /></span>
              </div>
              <h2 className="mt-3 text-xl font-bold text-white sm:text-2xl">How can I keep you safe today?</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-400">Paste a link and I'll scan it, describe a suspicious message, or ask how WebShield works.</p>
              <div className="mt-5 grid w-full gap-2.5 sm:grid-cols-2">
                {topicList.map(([icon, title, q], i) => (
                  <button key={title} onClick={() => send(q)} style={{ animationDelay: `${120 + i * 70}ms` }}
                    className="ss-fade-up group flex items-center gap-3 rounded-xl border border-line bg-white/[0.03] p-3 text-left transition hover:-translate-y-0.5 hover:border-emerald-400/50 hover:bg-emerald-400/10">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-400/10 text-lg">{icon}</span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">{title}</span><span className="mt-0.5 block truncate text-xs text-slate-400">{q}</span></span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {shown.map((m, i) => <Bubble key={m.id || i} m={m} canRegen={!compact && !sending && i === lastAssistantIdx} onRegen={regenerate} />)}

          {sending && (
            <div className="ss-pop flex gap-2.5">
              <Avatar />
              <div className="flex items-center gap-3 rounded-2xl rounded-bl-md border border-line bg-ink px-4 py-3" aria-label="ShieldSense is typing">
                <span className="flex items-center gap-1">{[0, 1, 2].map((d) => <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-emerald-400" style={{ animationDelay: `${d * 0.15}s` }} />)}</span>
                {!compact && stop && <button onClick={stop} className="text-xs text-slate-400 hover:text-white">Stop</button>}
              </div>
            </div>
          )}

          {compact && !hasUser && !sending && (
            <div className="space-y-2 pt-1">
              <p className="px-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Try asking</p>
              {SUGGEST.slice(0, 3).map((s, i) => (
                <button key={s} onClick={() => send(s)} className="group flex w-full items-center gap-3 rounded-xl border border-line bg-white/[0.03] px-3 py-2.5 text-left text-[13px] text-slate-200 transition hover:border-emerald-400/50 hover:bg-emerald-400/10">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-400/10 text-emerald-300">{['?', '🔗', '✉'][i]}</span>
                  <span className="flex-1">{s}</span>
                  <span className="text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-emerald-300">→</span>
                </button>
              ))}
            </div>
          )}

          {fu.length > 0 && (
            <div className="flex flex-wrap gap-2 pl-10">
              {fu.map((s, i) => <button key={s} onClick={() => send(s)} style={{ animationDelay: `${i * 80}ms` }} className="ss-fade-up rounded-full border border-line px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500 hover:text-emerald-300">{s}</button>)}
            </div>
          )}
        </div>
      </div>

      {!atBottom && (
        <button onClick={() => { stick.current = true; toBottom(true); }} className="ss-pop absolute bottom-24 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line bg-panel px-3 py-1.5 text-xs text-slate-200 shadow-lg hover:border-emerald-400/60">↓ Latest</button>
      )}

      {emergency && !dismissed.has(activeId) && (
        <div className="ss-pop mx-auto mb-2 w-[calc(100%-1.5rem)] max-w-3xl rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-red-300"><span className="ss-rec mr-2 inline-block h-2.5 w-2.5 rounded-full bg-red-400 align-middle" />If money is already gone, act within the hour</p>
            <button onClick={() => setDismissed((s) => new Set(s).add(activeId))} aria-label="Dismiss" className="text-slate-400 hover:text-white">✕</button>
          </div>
          <p className="mt-1 text-xs text-slate-300">Call your bank to block the payment, then report it. Speed matters.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a href="tel:1930" className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400">📞 Call 1930</a>
            <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer noopener" className="rounded-lg border border-red-400/40 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/10">Report at cybercrime.gov.in ↗</a>
          </div>
        </div>
      )}

      {compact ? (
        <form onSubmit={submit} className="border-t border-line p-3">
          <div className="flex items-center gap-2 rounded-full border border-line bg-ink py-1 pl-4 pr-1 transition focus-within:border-emerald-400/60 focus-within:ring-2 focus-within:ring-emerald-400/20">
            <input className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask or paste a link…" maxLength={2000} disabled={sending} aria-label="Message" />
            <button disabled={sending || !input.trim()} aria-label="Send" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-900 shadow-md shadow-emerald-500/30 transition enabled:hover:scale-105 disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </button>
          </div>
          <p className="mt-2 text-center text-[10px] text-slate-500">AI can make mistakes. Verify before sharing personal or payment details.</p>
        </form>
      ) : (
        <form onSubmit={submit} className="px-3 pb-3 pt-2">
          <div className="mx-auto max-w-3xl">
          {hasLink && !sending && <p className="ss-pop mb-2 px-1 text-xs text-emerald-300">🔍 Link detected. I'll scan it when you send.</p>}
          <div className="flex items-end gap-2 rounded-2xl border border-line bg-ink p-1.5 transition focus-within:border-emerald-400/60 focus-within:ring-2 focus-within:ring-emerald-400/20">
            <textarea ref={inputRef} rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} maxLength={2000}
              placeholder={listening ? 'Listening…' : 'Ask anything or paste a link…'} aria-label="Message"
              className="ss-noscroll max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500" />
            {SR && (
              <button type="button" onClick={toggleMic} aria-label={listening ? 'Stop voice input' : 'Start voice input'} aria-pressed={listening}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-300 transition hover:bg-white/5 ${listening ? 'ss-rec bg-red-500/15 text-red-300' : ''}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
            )}
            {sending
              ? <button type="button" onClick={stop} aria-label="Stop" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"><span className="h-3 w-3 rounded-sm bg-current" /></button>
              : <button disabled={!input.trim()} aria-label="Send" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-900 shadow-md shadow-emerald-500/30 transition enabled:hover:scale-105 disabled:opacity-40">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
              </button>}
          </div>
          {input.length > 1500 && <p className={`mt-1.5 px-1 text-right text-[10px] ${input.length > 1900 ? 'text-amber-400' : 'text-slate-500'}`}>{input.length}/2000</p>}
          </div>
        </form>
      )}
    </div>
  );
}