export const LEVEL_STYLE = {
  low: { color: '#10b981', text: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
  medium: { color: '#f59e0b', text: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
  high: { color: '#ef4444', text: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30' }
};

/** Circular 0–100 risk meter. */
export default function RiskGauge({ score, level, size = 160 }) {
  const s = LEVEL_STYLE[level] || LEVEL_STYLE.low;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, score)) / 100) * circ;

  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`Risk score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={`${dash} ${circ}`}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-4xl font-bold ${s.text}`}>{score}</span>
        <span className="text-xs text-slate-500">risk / 100</span>
      </div>
    </div>
  );
}
