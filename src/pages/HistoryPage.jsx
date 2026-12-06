import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useHistory from '../lib/useHistory.js';
import { LEVEL_STYLE } from '../components/RiskGauge.jsx';
import { clearLocalHistory, removeLocalHistory } from '../lib/localHistory.js';

export default function HistoryPage() {
  const { rows: all, local, refresh } = useHistory();
  const [filter, setFilter] = useState('all');
  const rows = useMemo(() => all.filter((r) => filter === 'all' || r.level === filter), [all, filter]);

  const del = (id) => { removeLocalHistory(id); refresh(); };
  const clear = () => { if (window.confirm('Clear all scans saved in this browser?')) { clearLocalHistory(); refresh(); } };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Scan history</h1>
          <p className="mt-2 text-slate-400">Your website scans, saved in this browser and in your account when you are signed in.</p>
        </div>
        {local.length > 0 && <button onClick={clear} className="btn-ghost py-2 text-sm">Clear history</button>}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter">
        {[['all', 'All'], ['high', 'Dangerous'], ['medium', 'Suspicious'], ['low', 'Safe']].map(([v, l]) => (
          <button key={v} role="tab" aria-selected={filter === v} onClick={() => setFilter(v)}
            className={`rounded-full border px-3 py-1 text-sm transition ${filter === v ? 'border-emerald-500 bg-emerald-500/10 text-white' : 'border-line text-slate-400 hover:bg-white/5'}`}>{l}</button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <p className="text-slate-300">{all.length === 0 ? 'No scans yet.' : 'No scans match this filter.'}</p>
          <div className="mt-4 flex justify-center gap-3"><Link to="/" className="btn-primary py-2 text-sm">Scan a website</Link></div>
        </div>
      ) : (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-slate-500"><tr>
              <th className="px-4 py-3">Item</th><th className="px-4 py-3">Verdict</th><th className="hidden px-4 py-3 md:table-cell">Main reason</th><th className="hidden px-4 py-3 sm:table-cell">When</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((h) => {
                const s = LEVEL_STYLE[h.level] || LEVEL_STYLE.low;
                return (
                  <tr key={h.id}>
                    <td className="max-w-[16rem] truncate px-4 py-3 font-mono text-slate-200" title={h.url}>{h.domain || h.url}</td>
                    <td className="px-4 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${s.bg} ${s.text}`}>{h.verdict} · {h.score}</span></td>
                    <td className="hidden max-w-xs truncate px-4 py-3 text-slate-400 md:table-cell">{h.reason || '—'}</td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 sm:table-cell">{new Date(h.createdAt).toLocaleString()}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {h.kind === 'url' && <Link to={`/scan?url=${encodeURIComponent(h.url)}`} className="mr-3 text-emerald-400 hover:underline">Rescan</Link>}
                      {!h.shared && <button onClick={() => del(h.id)} aria-label="Delete" className="text-slate-500 hover:text-red-400">✕</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
