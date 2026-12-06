import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RiskGauge, { LEVEL_STYLE } from './RiskGauge.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import ReportCard from './ReportCard.jsx';
import SiteProfile from './SiteProfile.jsx';

const STATUS = {
  pass: { icon: '✓', cls: 'bg-emerald-500/15 text-emerald-400' },
  warn: { icon: '!', cls: 'bg-amber-500/15 text-amber-400' },
  fail: { icon: '✕', cls: 'bg-red-500/15 text-red-400' },
  unknown: { icon: '?', cls: 'bg-slate-500/15 text-slate-400' }
};

/**
 * Turns ANY value into something React can safely render as text.
 * Prevents "Minified React error #31" (objects are not valid as a React child)
 * when the backend returns an object such as { domain, links } instead of a string.
 */
function txt(v) {
  if (v == null || v === false) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    if (v.domain) {
      const n = Array.isArray(v.links) ? v.links.length : null;
      return n === null ? String(v.domain) : `${v.domain} (${n} link${n === 1 ? '' : 's'})`;
    }
    const known = v.text ?? v.label ?? v.message ?? v.name ?? v.detail;
    if (known != null) return txt(known);
    try { return JSON.stringify(v); } catch { return ''; }
  }
  return String(v);
}

export default function ScanResult({ result }) {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [showRaw, setShowRaw] = useState(!!settings?.showTechnicalDetails);

  const s = LEVEL_STYLE[result.level] || LEVEL_STYLE.low || Object.values(LEVEL_STYLE)[0] || {};
  const advice = result.advice ?? {};
  const factors = Array.isArray(result.factors) ? result.factors : [];
  const checks = Array.isArray(result.checks) ? result.checks : [];
  const tips = Array.isArray(advice.tips) ? advice.tips : [];
  const actions = Array.isArray(advice.actions) ? advice.actions : [];

  const askAssistant = () => {
    // Respect the "Share scan results with ShieldSense" setting
    if (!settings?.shareScanWithAssistant) return navigate('/assistant');
    const scan = {
      url: result.url,
      verdict: result.verdict,
      score: result.score,
      factors: factors.map((f) => txt(f?.text)),
      summary: txt(result.report?.summary),
      pageTitle: txt(result.details?.page?.title)
    };
    try { sessionStorage.setItem('ws:lastScan', JSON.stringify(scan)); } catch { /* ignore */ }
    navigate('/assistant', { state: { scan } });
  };

  return (
    <div className="space-y-6">
      {/* Verdict */}
      <div className={`card flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center ${s.border || ''}`}>
        <RiskGauge score={result.score} level={result.level} />
        <div className="flex-1 text-center sm:text-left">
          <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${s.bg || ''} ${s.text || ''}`}>{txt(result.verdict)}</span>
          <h2 className="mt-2 break-all text-xl font-semibold text-white">{txt(result.domain)}</h2>
          {result.finalUrl && result.finalUrl !== result.url && (
            <p className="mt-1 break-all text-sm text-amber-300">Redirects to: {txt(result.finalUrl)}</p>
          )}
          <p className="mt-3 text-slate-300">{txt(advice.message)}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            <button onClick={askAssistant} className="btn-ghost py-2 text-sm">💬 Ask ShieldSense about this</button>
            {actions.map((a, i) => (
              <a key={a?.url ?? i} href={a?.url} target="_blank" rel="noreferrer" className="btn-ghost py-2 text-sm">{txt(a?.label)} ↗</a>
            ))}
          </div>
        </div>
      </div>

      <SiteProfile profile={result.report?.profile} />

      <ReportCard result={result} />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Why */}
        <div className="card p-6 lg:col-span-3">
          <h3 className="font-semibold text-white">Why this score?</h3>
          {factors.length === 0 ? (
            <p className="mt-3 text-slate-400">No warning signs were found in any of the checks.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {factors.map((f, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 h-fit shrink-0 rounded-md bg-red-500/10 px-2 py-0.5 text-xs font-bold text-red-300">+{txt(f?.points)}</span>
                  <div>
                    <p className="text-slate-200">{txt(f?.text)}</p>
                    <p className="text-xs text-slate-500">{txt(f?.category)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 rounded-xl bg-ink p-4">
            <h4 className="text-sm font-semibold text-slate-300">What should I do?</h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-400">
              {tips.map((t, i) => <li key={i}>{txt(t)}</li>)}
            </ul>
          </div>
        </div>

        {/* Checklist */}
        <div className="card p-6 lg:col-span-2">
          <h3 className="font-semibold text-white">Checks performed</h3>
          <ul className="mt-4 space-y-3">
            {checks.map((c, i) => {
              const st = STATUS[c?.status] || STATUS.unknown;
              return (
                <li key={c?.name ? txt(c.name) : i} className="flex gap-3">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${st.cls}`}>{st.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-200">{txt(c?.name)}</p>
                    <p className="break-words text-xs text-slate-500">{txt(c?.detail)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-xs text-slate-600">
            {typeof result.durationMs === 'number' && <>Scanned in {(result.durationMs / 1000).toFixed(1)}s</>}
            {result.scannedAt && <> · {new Date(result.scannedAt).toLocaleString()}</>}
          </p>
        </div>
      </div>

      <div className="text-center">
        <button onClick={() => setShowRaw(!showRaw)} className="text-sm text-slate-500 hover:text-slate-300">
          {showRaw ? 'Hide' : 'Show'} technical details
        </button>
        {showRaw && (
          <pre className="card mt-3 max-h-96 overflow-auto p-4 text-left text-xs text-slate-400">{JSON.stringify(result.details, (k, v) => (k === 'reading' ? undefined : v), 2)}</pre>
        )}
      </div>
    </div>
  );
}