import ChatView from '../components/ChatView.jsx';
import useChat from '../lib/useChat.js';

const TOPICS = [
  ['🔍', 'Check a link', 'Is sbi-kyc-update.in safe?'],
  ['📩', 'Suspicious SMS', 'I got an SMS saying my KYC expired. Is it a scam?'],
  ['💸', 'Lost money', 'I paid on a fake website. What should I do now?'],
  ['🔑', 'OTP and UPI', 'Is it safe to enter my UPI PIN to receive money?'],
  ['🧩', 'How it works', 'How does WebShield scan a link?'],
  ['👤', 'Account help', 'Do I need to sign in to use WebShield?']
];

export default function AssistantPage() {
  const chat = useChat();
  const { mode } = chat;
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">AI safety assistant</p>
          <h1 className="text-3xl font-bold text-white">ShieldSense</h1>
          <p className="mt-1 text-slate-400">Ask about any scam, message or website, or anything about WebShield itself.</p>
        </div>
        <div className="flex items-center gap-2">
          {mode && <span className="rounded-full border border-line px-3 py-1 text-xs text-slate-400" title={mode === 'ai' ? 'Answers any question using AI' : 'Answers from the built-in safety knowledge base'}>{mode === 'ai' ? '✨ AI mode' : '📚 Knowledge-base mode'}</span>}
          <button onClick={chat.reset} className="btn-ghost py-1.5 text-sm">New chat</button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <aside className="order-2 space-y-4 lg:order-1">
          <div className="card p-4">
            <p className="label !mb-3">Quick topics</p>
            <div className="space-y-1.5">
              {TOPICS.map(([i, t, q]) => (
                <button key={t} onClick={() => chat.send(q)} disabled={chat.sending} className="menu-item w-full text-left disabled:opacity-50"><span className="menu-ico">{i}</span>{t}</button>
              ))}
            </div>
          </div>
          <div className="card border-red-500/30 bg-red-500/5 p-4 text-sm text-slate-300">
            <p className="font-semibold text-red-300">Lost money to a scam?</p>
            <p className="mt-1">Call <b className="text-white">1930</b> now and report at <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">cybercrime.gov.in</a>. Speed matters.</p>
          </div>
          <p className="px-1 text-xs text-slate-500">ShieldSense can make mistakes. Never share OTPs, PINs or passwords in this chat.</p>
        </aside>

        <section className="card order-1 flex h-[calc(100vh-14rem)] min-h-[520px] flex-col overflow-hidden p-0 lg:order-2" aria-label="Chat with ShieldSense">
          <div className="flex items-center gap-3 border-b border-line bg-gradient-to-r from-emerald-500/10 to-sky-500/5 px-4 py-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-400/15 ring-1 ring-emerald-400/40"><img src="/shield.svg" alt="" className="h-6 w-6" /></span>
            <div><p className="font-semibold text-white">ShieldSense</p><p className="text-xs text-emerald-300">● Online · replies in seconds</p></div>
          </div>
          <div className="min-h-0 flex-1"><ChatView chat={chat} /></div>
        </section>
      </div>
    </div>
  );
}
