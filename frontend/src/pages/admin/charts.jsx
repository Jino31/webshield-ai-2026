// Small SVG charts for the admin dashboard (no chart library needed).
const C = { high: '#f87171', medium: '#fbbf24', low: '#34d399' };

export function StackedBars({ days }) {
  const W = 640; const H = 190; const pad = { l: 28, r: 8, t: 10, b: 26 };
  const max = Math.max(4, ...days.map((d) => d.total));
  const bw = (W - pad.l - pad.r) / days.length;
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Scans per day for the last 14 days">
      {ticks.map((t) => (<g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="currentColor" className="text-slate-500/20" /><text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-slate-500" fontSize="10">{t}</text></g>))}
      {days.map((d, i) => {
        let top = d.total; const x = pad.l + i * bw + bw * 0.18; const w = bw * 0.64;
        return (<g key={d.date}>
          <title>{`${d.date}: ${d.total} scans (${d.high} dangerous, ${d.medium} suspicious, ${d.low} safe)`}</title>
          {['high', 'medium', 'low'].map((k) => { const h = (d[k] / max) * (H - pad.t - pad.b); const yy = y(top); top -= d[k]; return h > 0 ? <rect key={k} x={x} y={yy} width={w} height={h} fill={C[k]} rx="2" /> : null; })}
          {i % 2 === 0 && <text x={x + w / 2} y={H - 8} textAnchor="middle" className="fill-slate-500" fontSize="10">{d.date.slice(5)}</text>}
        </g>);
      })}
    </svg>
  );
}

export function Donut({ parts, size = 150 }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = 52; const circ = 2 * Math.PI * r; let off = 0;
  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Verdict split">
        <circle cx="70" cy="70" r={r} fill="none" stroke="currentColor" strokeWidth="16" className="text-slate-500/15" />
        {total > 0 && parts.map((p) => { const len = (p.value / total) * circ; const el = <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />; off += len; return el; })}
        <text x="70" y="68" textAnchor="middle" className="fill-white" fontSize="22" fontWeight="700">{total}</text>
        <text x="70" y="86" textAnchor="middle" className="fill-slate-400" fontSize="10">scans</text>
      </svg>
      <ul className="space-y-1.5 text-sm">{parts.map((p) => <li key={p.label} className="flex items-center gap-2 text-slate-300"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />{p.label}<b className="ml-auto pl-4 text-white">{p.value}</b></li>)}</ul>
    </div>
  );
}

export const LEVEL_COLORS = C;
