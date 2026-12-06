import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

const CHECKS = [
  ['🧠', 'AI model', 'Machine-learning model trained on 235,000+ real phishing and legitimate URLs.'],
  ['🛡️', 'Threat databases', 'Checked against Google Safe Browsing and VirusTotal blacklists.'],
  ['🔒', 'SSL certificate', 'Is the connection encrypted, and is the certificate valid and trusted?'],
  ['📅', 'Domain age', 'Most scam sites are only days or weeks old. We look up when it was registered.'],
  ['🎭', 'Brand impersonation', 'Catches lookalikes like paypa1.com, amaz0n.in or sbi-kyc-update.in.'],
  ['🔗', 'URL tricks', 'IP addresses, hidden "@" redirects, lookalike characters and link shorteners.'],
  ['📄', 'Live page analysis', 'Opens the page safely to find fake login forms and hidden code.'],
  ['↪️', 'Redirects', 'Follows every redirect to see where the link really takes you.'],
  ['👥', 'Community reports', 'Scam reports from other users, verified by our team.']
];

const STEPS = [
  ['1', 'Paste a link', 'Copy any suspicious link from SMS, WhatsApp, email, Instagram or an ad.'],
  ['2', 'We run 9 checks', 'All checks run at the same time and finish in a few seconds.'],
  ['3', 'Get a clear answer', 'A 0–100 risk score, every reason explained, and what to do next.']
];

const SCAMS = [
  ['KYC / bank update', '"Your SBI account will be blocked today, update KYC here…"'],
  ['Electricity bill', '"Your power will be cut tonight, call this officer…"'],
  ['Parcel delivery', '"Your India Post parcel is on hold, pay ₹25 re-delivery fee…"'],
  ['Part-time job', '"Earn ₹5,000/day by liking YouTube videos…"'],
  ['Fake shopping sale', '"iPhone at 90% off, today only…"'],
  ['UPI "receive money"', '"Enter your PIN to receive ₹2,000…" (you never need a PIN to receive)']
];

export default function HomePage() {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api('/reports/recent').then((d) => setStats(d.stats)).catch(() => {});
  }, []);

  const startScan = (e) => {
    e.preventDefault();
    const target = url.trim();
    navigate(target ? `/scan?url=${encodeURIComponent(target)}` : '/scan');
  };

  return (
    <div className="space-y-24 pb-8">
      {/* ---------- Hero ---------- */}
      <section className="mx-auto max-w-3xl pt-10 text-center">
        <p className="mb-4 inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          Free · No sign-up · Results in seconds
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
          Check any link <span className="text-emerald-400">before</span> you click it
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-400">
          WebShield AI tells you whether a website is fake, unsafe or a scam using an AI model, global threat databases and live page analysis, explained in plain language.
        </p>

        <form onSubmit={startScan} className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
          <input
            className="input flex-1 text-base"
            placeholder="Paste a link, e.g. sbi-kyc-update.in"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            inputMode="url"
            aria-label="Website address to scan"
          />
          <button className="btn-primary sm:w-44">Scan for free</button>
        </form>
        <p className="mt-3 text-sm text-slate-500">
          Or <Link to="/assistant" className="text-emerald-400 hover:underline">ask our AI assistant</Link> about a suspicious message.
        </p>
      </section>

      {/* ---------- How it works ---------- */}
      <section>
        <h2 className="text-center text-2xl font-bold text-white sm:text-3xl">How it works</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map(([n, title, text]) => (
            <div key={n} className="card p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 font-bold text-on-accent">{n}</span>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- What we check ---------- */}
      <section>
        <h2 className="text-center text-2xl font-bold text-white sm:text-3xl">9 security checks in every scan</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-400">No single check is perfect, so WebShield combines them all into one risk score and shows you every reason.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHECKS.map(([icon, title, text]) => (
            <div key={title} className="card p-5">
              <div className="text-2xl">{icon}</div>
              <h3 className="mt-2 font-semibold text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Risk levels ---------- */}
      <section className="card p-6 sm:p-8">
        <h2 className="text-2xl font-bold text-white">What the score means</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ['0–34', 'Likely safe', 'No major warning signs. Still check the address before entering passwords.', 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'],
            ['35–69', 'Suspicious', 'Some warning signs. Don\'t enter personal or payment details unless you\'re sure.', 'text-amber-400 bg-amber-500/10 border-amber-500/30'],
            ['70–100', 'Dangerous', 'Strong signs of a scam. Close the page and report it.', 'text-red-400 bg-red-500/10 border-red-500/30']
          ].map(([range, label, text, cls]) => (
            <div key={label} className={`rounded-xl border p-5 ${cls}`}>
              <p className="text-sm font-medium opacity-80">{range}</p>
              <p className="text-xl font-bold">{label}</p>
              <p className="mt-2 text-sm text-slate-300">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Common scams ---------- */}
      <section>
        <h2 className="text-center text-2xl font-bold text-white sm:text-3xl">Common scams in India right now</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-400">If you get a message like these, scan the link first, or just ignore it.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SCAMS.map(([title, example]) => (
            <div key={title} className="card p-5">
              <h3 className="font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm italic text-slate-400">{example}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Community ---------- */}
      <section className="card flex flex-col items-center gap-6 p-8 text-center md:flex-row md:text-left">
        <div className="flex-1">
          <h2 className="text-2xl font-bold text-white">Seen a scam website? Report it.</h2>
          <p className="mt-2 text-slate-400">Every verified report raises that site's risk score for everyone who scans it, so one report can protect many people.</p>
          {stats && stats.total > 0 && (
            <p className="mt-3 text-sm text-slate-500">{stats.total} reports received so far · {stats.verified} verified</p>
          )}
        </div>
        <Link to="/report" className="btn-ghost shrink-0">Report a scam</Link>
      </section>

      {/* ---------- Emergency ---------- */}
      <section className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
        <h2 className="text-xl font-bold text-white">Already lost money to a scam?</h2>
        <p className="mx-auto mt-2 max-w-2xl text-slate-300">
          Act fast. Call the national cyber-crime helpline <b className="text-white">1930</b> immediately and report at{' '}
          <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="font-semibold text-emerald-400 hover:underline">cybercrime.gov.in</a>.
          Then call your bank to block your card or UPI.
        </p>
      </section>
    </div>
  );
}
