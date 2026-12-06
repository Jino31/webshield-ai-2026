import { useSettings } from '../context/SettingsContext.jsx';

const DOT = { good: 'bg-emerald-400', warn: 'bg-amber-400', bad: 'bg-red-400', info: 'bg-slate-500' };

/**
 * Turns ANY value into text React can render. Prevents "React error #31"
 * (objects are not valid as a React child) when a report value is an object
 * such as { domain, links } instead of a plain string.
 */
function txt(v) {
  if (v == null || v === false) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    if (v.domain) {
      const n = Array.isArray(v.links) ? v.links.length : typeof v.links === 'number' ? v.links : null;
      return n === null ? String(v.domain) : `${v.domain} (${n} link${n === 1 ? '' : 's'})`;
    }
    const known = v.name ?? v.label ?? v.text ?? v.message ?? v.value ?? v.url;
    if (known != null) return txt(known);
    try { return JSON.stringify(v); } catch { return ''; }
  }
  return String(v);
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// The written report the scanner sends back after reading the page.
export default function ReportCard({ result }) {
  const { settings } = useSettings();
  const { report, reportHtml } = result;
  if (!report) return null;

  const base = `webshield-report-${String(result.domain || 'site').replace(/[^a-z0-9.-]/gi, '_')}`;
  const sections = Array.isArray(report.sections) ? report.sections : [];

  const downloadHtml = () => reportHtml && save(new Blob([reportHtml], { type: 'text/html' }), `${base}.html`);
  const downloadJson = () => save(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }), `${base}.json`);
  const openReport = () => {
    if (!reportHtml) return;
    const url = URL.createObjectURL(new Blob([reportHtml], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <section className="card p-6" aria-label="Scan report">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-white">Your scan report</h3>
          {report.generatedAt && <p className="text-xs text-slate-500">Generated {new Date(report.generatedAt).toLocaleString()}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openReport} disabled={!reportHtml} className="btn-primary py-2 text-sm">Open full report</button>
          <button onClick={downloadHtml} disabled={!reportHtml} className="btn-ghost py-2 text-sm">Download HTML</button>
          <button onClick={downloadJson} className="btn-ghost py-2 text-sm">Download JSON</button>
        </div>
      </div>

      <p className="mt-4 rounded-xl bg-ink p-4 leading-relaxed text-slate-300">{txt(report.summary)}</p>

      <div className="mt-4 space-y-3">
        {sections.map((sec, i) => {
          const items = Array.isArray(sec?.items) ? sec.items : [];
          return (
            <details key={`${txt(sec?.title)}-${i}`} open={!!settings?.showTechnicalDetails || i === 2} className="rounded-xl border border-line">
              <summary className="cursor-pointer select-none px-4 py-3 font-medium text-slate-200">{txt(sec?.title)}</summary>
              <dl className="divide-y divide-line border-t border-line px-4">
                {items.map((it, j) => (
                  <div key={`${txt(it?.label)}-${j}`} className="grid gap-1 py-2.5 sm:grid-cols-3 sm:gap-4">
                    <dt className="flex items-start gap-2 text-sm text-slate-500">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[it?.status] || DOT.info}`} />{txt(it?.label)}
                    </dt>
                    <dd className="break-words text-sm text-slate-200 sm:col-span-2">{txt(it?.value)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          );
        })}
      </div>
    </section>
  );
}