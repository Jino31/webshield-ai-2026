import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const TYPES = {
  idea: { icon: '💡', label: 'Idea', placeholder: 'e.g. It would help if I could scan several links at once.', examples: ['Add a way to scan several links at once.', 'Please add Hindi and Tamil language support.', 'A browser extension would be very useful.'] },
  bug: { icon: '🐞', label: 'Bug', placeholder: 'e.g. The scan button did nothing when I pasted a link from WhatsApp.', examples: ['The scan button did nothing when I pasted a link from WhatsApp.', 'The page jumps to the bottom when I open the history.', 'The report PDF has an empty page at the end.'] },
  wrong_result: { icon: '🎯', label: 'Wrong result', placeholder: 'e.g. example.com was marked Suspicious but it is my official website.', examples: ['A website I trust was marked Suspicious. The domain is: ', 'A scam link I received was marked Safe. The link is: ', 'The site type shown was wrong for: '] },
  praise: { icon: '👏', label: 'Praise', placeholder: 'e.g. It stopped me from paying on a fake shopping site. Thank you!', examples: ['It stopped me from paying on a fake shopping site. Thank you!', 'The reasons are explained in very simple words.', 'ShieldSense answered all my questions about KYC scams.'] },
  other: { icon: '💬', label: 'Other', placeholder: 'e.g. How can my college use WebShield for awareness sessions?', examples: ['How can my college use WebShield for awareness sessions?', 'Can I get the data to use in a project?', 'I want to partner with you.'] }
};

export default function FeedbackPage() {
  const { user } = useAuth();
  const [type, setType] = useState('idea');
  const [rating, setRating] = useState(0);
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', message: '' });
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Fill name and email as soon as the user signs in (without overwriting what they typed)
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email })); }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true); setStatus(null);
    try {
      const res = await api('/feedback', { method: 'POST', body: { ...form, type, rating: rating || undefined } });
      setStatus({ ok: true, text: res.message });
      setForm((f) => ({ ...f, message: '' })); setRating(0);
    } catch (err) { setStatus({ ok: false, text: err.message }); } finally { setSending(false); }
  };
  const t = TYPES[type];

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">We read every message</p>
      <h1 className="text-3xl font-bold text-white">Feedback</h1>
      <p className="mt-2 text-slate-400">Found a wrong result, a bug, or have an idea? Tell us and it goes straight to the WebShield team.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <form onSubmit={submit} className="card space-y-5 p-6">
          {user && <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">Signed in as <b>{user.email}</b>. Your details are filled in.</p>}

          <div>
            <p className="label">What is this about?</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Feedback type">
              {Object.entries(TYPES).map(([k, v]) => (
                <button type="button" key={k} role="radio" aria-checked={type === k} onClick={() => setType(k)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition ${type === k ? 'border-emerald-500 bg-emerald-500/10 text-white' : 'border-line text-slate-400 hover:bg-white/5'}`}>{v.icon} {v.label}</button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="name">Name</label><input id="name" className="input" required maxLength={100} placeholder="e.g. Priya Sharma" value={form.name} onChange={set('name')} /></div>
            <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" className="input" required placeholder="e.g. priya@gmail.com" value={form.email} onChange={set('email')} /></div>
          </div>

          <div>
            <p className="label">How is your experience so far?</p>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(rating === n ? 0 : n)}
                  className={`text-3xl leading-none transition hover:scale-110 ${n <= rating ? 'text-amber-400' : 'text-slate-600'}`}>★</button>
              ))}
              <span className="ml-2 text-sm text-slate-500">{rating ? ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][rating] : 'Optional'}</span>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="msg">Message</label>
            <textarea id="msg" className="input min-h-32" required maxLength={2000} placeholder={t.placeholder} value={form.message} onChange={set('message')} />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span className="text-slate-500">Examples, tap to use:</span>
              {t.examples.map((ex) => <button type="button" key={ex} onClick={() => setForm((f) => ({ ...f, message: ex }))} className="rounded-full border border-line px-2.5 py-1 text-slate-400 transition hover:border-emerald-500 hover:text-emerald-300">{ex.length > 52 ? `${ex.slice(0, 52)}…` : ex}</button>)}
              <span className="ml-auto text-slate-600">{form.message.length}/2000</span></div>
          </div>

          {status && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${status.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{status.ok ? '✓ ' : ''}{status.text}</p>}
          <button className="btn-primary w-full" disabled={sending}>{sending ? 'Sending…' : 'Send feedback'}</button>
        </form>

        <aside className="space-y-4">
          <div className="card p-5"><h2 className="font-semibold text-white">What happens next</h2>
            <ol className="mt-3 space-y-3 text-sm text-slate-300">
              {['Your message reaches the admin dashboard instantly.', 'The team reads it and marks it as reviewed.', 'Wrong results are used to improve the checks.'].map((x, i) => <li key={x} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-400">{i + 1}</span>{x}</li>)}
            </ol></div>
          <div className="card border-red-500/30 bg-red-500/5 p-5 text-sm text-slate-300"><p className="font-semibold text-red-300">Lost money to a scam?</p><p className="mt-1">Feedback is not an emergency line. Call <b className="text-white">1930</b> and report at cybercrime.gov.in.</p></div>
        </aside>
      </div>
    </div>
  );
}
