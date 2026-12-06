import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import useHistory from '../lib/useHistory.js';
import { clearLocalHistory } from '../lib/localHistory.js';
import { LEVEL_STYLE } from '../components/RiskGauge.jsx';

const Stat = ({ icon, label, value, tone }) => (
  <div className="card p-4"><div className="flex items-center justify-between"><span className="text-2xl">{icon}</span><span className={`text-3xl font-bold ${tone || 'text-white'}`}>{value}</span></div><p className="mt-2 text-sm text-slate-400">{label}</p></div>
);

export default function ProfilePage() {
  const { user, signOut, openLogin } = useAuth();
  const { rows, refresh } = useHistory();
  const nav = useNavigate();

  if (!user) return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="text-5xl">👤</div>
      <h1 className="mt-4 text-2xl font-bold text-white">Sign in to see your profile</h1>
      <p className="mt-2 text-slate-400">Your profile shows your scan statistics and keeps your history linked to your account.</p>
      <button onClick={openLogin} className="btn-primary mt-6 px-8">Sign in</button>
    </div>
  );

  const verifiedRows = rows.filter((r) => r.verdict !== 'Not verified');
  const count = (l) => verifiedRows.filter((r) => r.level === l).length;
  const joined = (() => { try { return localStorage.getItem('ws:joined') || null; } catch { return null; } })();
  const score = verifiedRows.length ? Math.round((count('low') / verifiedRows.length) * 100) : null;
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="card overflow-hidden p-0">
        <div className="h-28 bg-gradient-to-r from-emerald-500/40 via-teal-500/30 to-sky-500/30" />
        <div className="flex flex-col items-center gap-4 px-6 pb-6 sm:flex-row sm:items-end">
          <div className="-mt-12">
            {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" className="h-24 w-24 rounded-full border-4 border-[var(--ws-panel,#0f172a)] object-cover shadow-lg" /> :
              <span className="grid h-24 w-24 place-items-center rounded-full border-4 border-[var(--ws-panel,#0f172a)] bg-emerald-500 text-3xl font-bold text-on-accent shadow-lg">{initials}</span>}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h1 className="text-2xl font-bold text-white">{user.name}</h1>
            <p className="text-slate-400">{user.email}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">{user.provider === 'google' || user.provider === 'firebase' ? 'Google account' : 'Quick sign-in'}</span>
              {joined && <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-slate-400">Member since {new Date(joined).toLocaleDateString()}</span>}
            </div>
          </div>
          <button onClick={() => { signOut(); nav('/'); }} className="btn-ghost py-2 text-sm">Sign out</button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon="🔍" label="Links checked" value={rows.length} />
        <Stat icon="✅" label="Safe" value={count('low')} tone="text-emerald-400" />
        <Stat icon="⚠️" label="Suspicious" value={count('medium')} tone="text-amber-400" />
        <Stat icon="⛔" label="Dangerous" value={count('high')} tone="text-red-400" />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="card p-5">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Recent scans</h2><Link to="/history" className="text-sm text-emerald-400 hover:underline">View all</Link></div>
          {rows.length === 0 ? <p className="mt-4 text-sm text-slate-400">No scans yet. <Link to="/" className="text-emerald-400 hover:underline">Check your first link</Link>.</p> : (
            <ul className="mt-3 divide-y divide-line">
              {rows.slice(0, 6).map((h) => { const s = LEVEL_STYLE[h.level] || LEVEL_STYLE.low; return (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="min-w-0"><span className="block truncate font-mono text-slate-200">{h.domain || h.url}</span><span className="text-xs text-slate-500">{new Date(h.createdAt).toLocaleString()}</span></span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${s.bg} ${s.text}`}>{h.verdict} · {h.score}</span></li>); })}
            </ul>)}
        </section>

        <aside className="space-y-4">
          <div className="card p-5"><h2 className="font-semibold text-white">Safety habit</h2>
            {score === null ? <p className="mt-2 text-sm text-slate-400">Scan a few links to see your safety summary.</p> : (
              <><p className="mt-2 text-3xl font-bold text-emerald-400">{score}%</p><p className="text-sm text-slate-400">of the links we could verify were safe. Keep checking before you click.</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${score}%` }} /></div></>)}
          </div>
          <div className="card space-y-1 p-3">
            {[['/', '🔍', 'Scan a link'], ['/assistant', '💬', 'Ask ShieldSense'], ['/feedback', '✉️', 'Send feedback'], ['/settings', '⚙️', 'Settings']].map(([to, i, l]) => <Link key={to} to={to} className="menu-item"><span className="menu-ico">{i}</span>{l}</Link>)}
            <button onClick={() => { if (window.confirm('Clear all scans saved in this browser?')) { clearLocalHistory(); refresh(); } }} className="menu-item w-full text-left text-red-300"><span className="menu-ico">🗑️</span>Clear saved scans</button>
          </div>
        </aside>
      </div>
    </div>
  );
}