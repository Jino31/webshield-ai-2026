import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import ScanResult from '../components/ScanResult.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { addLocalHistory } from '../lib/localHistory.js';

const STEPS = ['Checking threat databases…', 'Running AI model…', 'Inspecting SSL certificate…',
  'Looking up domain age…', 'Opening the page safely…', 'Calculating risk score…'];

const EXAMPLES = ['google.com', 'http://paypa1-secure-login.xyz/verify', 'sbi-kyc-update.in'];

export default function ScanPage() {
  const [params, setParams] = useSearchParams();
  const [url, setUrl] = useState(params.get('url') || '');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const resultRef = useRef(null);
  const { guard, recordScan, scansLeft } = useAuth();

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
    return () => clearInterval(t);
  }, [loading]);

  // A link sent from the Home page (/scan?url=...) is scanned automatically
  const autoScanned = useRef(false);
  useEffect(() => {
    const incoming = params.get('url');
    if (incoming && !autoScanned.current) {
      autoScanned.current = true;
      scan(null, incoming);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scan = async (e, override) => {
    e?.preventDefault();
    const target = (override ?? url).trim();
    if (!target) return setError('Paste a link to check.');
    if (override) setUrl(override);
    guard(() => runScan(target));
  };

  const runScan = async (target) => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api('/scan', { method: 'POST', body: { url: target } });
      setResult(data);
      recordScan();
      addLocalHistory({ kind: 'url', url: data.url || target, domain: data.domain, level: data.level, verdict: data.verdict, score: data.score, reason: data.factors?.[0]?.text || '' });
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-10">
      <section className="mx-auto max-w-3xl pt-6 text-center">
        <p className="mb-3 inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          AI model · Threat databases · SSL · Domain age · Live page analysis
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">Website scanner</h1>
        <p className="mt-4 text-lg text-slate-400">Paste any link from an SMS, WhatsApp, email or ad. WebShield runs 9 security checks and explains the result in plain language.</p>

        <form onSubmit={scan} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <input
            className="input flex-1 text-base"
            placeholder="e.g. https://example.com/login"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
            ref={(el) => el && !el.dataset.f && (el.dataset.f = '1', el.focus({ preventScroll: true }))}
            inputMode="url"
            aria-label="Website address to scan"
          />
          <button className="btn-primary sm:w-40" disabled={loading}>
            {loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-on-accent border-t-transparent" /> : 'Scan now'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm text-slate-500">
          Try:
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => scan(null, ex)} disabled={loading} className="text-slate-400 underline decoration-dotted hover:text-emerald-400">{ex}</button>
          ))}
        </div>

        {loading && (
          <div className="mt-8" role="status" aria-live="polite">
            <div className="radar" aria-hidden="true">
              <span className="radar-ping" style={{ left: '30%', top: '28%' }} />
              <span className="radar-ping" style={{ left: '66%', top: '58%', animationDelay: '.7s' }} />
              <span className="radar-ping" style={{ left: '44%', top: '74%', animationDelay: '1.3s' }} />
            </div>
            <p className="mt-4 text-sm font-medium text-emerald-300">{STEPS[step]}</p>
            <div className="mx-auto mt-3 h-1.5 w-64 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-emerald-400 transition-all duration-700" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
            </div>
            <ul className="mx-auto mt-4 grid max-w-md gap-1.5 text-left text-xs text-slate-400 sm:grid-cols-2">
              {STEPS.map((t, i) => (
                <li key={t} className={`flex items-center gap-2 transition ${i <= step ? 'text-slate-200' : 'opacity-40'}`}>
                  <span className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${i < step ? 'bg-emerald-500 text-on-accent' : i === step ? 'animate-pulse bg-emerald-400/30 text-emerald-300' : 'bg-white/10'}`}>{i < step ? '✓' : ''}</span>{t.replace('…', '')}
                </li>
              ))}
            </ul>
          </div>
        )}
        {!loading && scansLeft !== Infinity && <p className="mt-4 text-xs text-slate-500">{scansLeft > 0 ? `${scansLeft} free scan${scansLeft === 1 ? '' : 's'} left before sign-in` : 'Sign in to keep scanning'}</p>}
        {error && <p className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
      </section>

      <div ref={resultRef} className="scroll-mt-24">
        {result && <ScanResult result={result} />}
      </div>

      {!result && !loading && (
        <section className="grid gap-4 sm:grid-cols-3">
          {[
            ['🧠', 'AI model', 'Trained on 235,000+ real phishing and legitimate URLs.'],
            ['🛡️', 'Threat intelligence', 'Checked against Google Safe Browsing and VirusTotal.'],
            ['🔍', 'Live page analysis', 'Finds fake login forms, brand impersonation and hidden code.']
          ].map(([icon, title, text]) => (
            <div key={title} className="card p-5">
              <div className="text-2xl">{icon}</div>
              <h3 className="mt-2 font-semibold text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
