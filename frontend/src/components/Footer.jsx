import { Link } from 'react-router-dom';

const COLS = [
  ['Protect', [['/report', 'Report a scam'], ['/assistant', 'ShieldSense AI']]],
  ['Account', [['/history', 'Scan history'], ['/profile', 'My profile'], ['/settings', 'Settings'], ['/feedback', 'Feedback']]]
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-panel/40 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4">
        <div className="grid gap-10 py-12 md:grid-cols-[1.6fr_1fr_1fr_1.3fr]">
          <div>
            <Link to="/" className="flex items-center gap-2.5 font-bold text-white"><img src="/shield.svg" alt="" className="h-8 w-8" /><span className="text-lg tracking-tight">WebShield <span className="text-emerald-400">AI</span></span></Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">Check links, websites and screenshots before you trust them. AI, threat databases, SSL and live page analysis in one place.</p>
          </div>
          {COLS.map(([t, links]) => (
            <div key={t}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">{t}</h3>
              <ul className="mt-4 space-y-2.5">{links.map(([to, l]) => <li key={l}><Link to={to} className="foot-link">{l}</Link></li>)}</ul>
            </div>
          ))}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Need urgent help?</h3>
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-slate-300">
              Lost money to a scam? Call <b className="text-red-300">1930</b>, the National Cyber Crime Helpline.
              <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="mt-2 block font-medium text-emerald-400 hover:underline">cybercrime.gov.in ↗</a>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-line py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} WebShield AI. All rights reserved. <Link to="/admin" className="ml-2 text-slate-600 hover:text-slate-400">Admin</Link></p>
          <p>Results are guidance only. Always verify before sharing personal or payment details.</p>
        </div>
      </div>
    </footer>
  );
}
