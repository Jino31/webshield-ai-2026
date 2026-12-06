import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, getAdminToken, setAdminToken } from './admin/adminApi.js';
import { StackedBars, Donut, LEVEL_COLORS } from './admin/charts.jsx';

const LEVEL = { high: ['Dangerous', 'bg-red-500/15 text-red-400'], medium: ['Suspicious', 'bg-amber-500/15 text-amber-400'], low: ['Safe', 'bg-emerald-500/15 text-emerald-400'], nv: ['Not verified', 'bg-slate-500/15 text-slate-300'] };
const TABS = [['overview', '📊', 'Overview'], ['scans', '🔍', 'Scans'], ['feedback', '✉️', 'Feedback'], ['reports', '🚩', 'Scam reports'], ['users', '👥', 'Users'], ['system', '🛠️', 'System']];
const ago = (iso) => { const s = Math.max(1, Math.round((Date.now() - new Date(iso)) / 1000)); if (s < 60) return `${s}s ago`; if (s < 3600) return `${Math.round(s / 60)}m ago`; if (s < 86400) return `${Math.round(s / 3600)}h ago`; return `${Math.round(s / 86400)}d ago`; };
const Pill = ({ level, verdict }) => { const [t, c] = LEVEL[verdict === 'Not verified' ? 'nv' : level] || LEVEL.low; return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${c}`}>{t}</span>; };
const Empty = ({ children }) => <p className="px-4 py-10 text-center text-sm text-slate-500">{children}</p>;
const Card = ({ title, action, children, className = '' }) => (<section className={`card p-5 ${className}`}><div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-semibold text-white">{title}</h3>{action}</div>{children}</section>);

function Kpi({ icon, label, value, sub, tone = 'text-white' }) {
  return (<div className="card p-4"><div className="flex items-start justify-between"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><span className="text-lg">{icon}</span></div><p className={`mt-2 text-3xl font-bold ${tone}`}>{value}</p>{sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}</div>);
}

function Login({ onDone }) {
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [configured, setConfigured] = useState(true);
  useEffect(() => { adminApi('/status').then((d) => setConfigured(d.configured)).catch(() => {}); }, []);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const d = await adminApi('/login', { method: 'POST', body: f }); setAdminToken(d.token); onDone(d.email); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8 shadow-2xl">
        <div className="text-center"><img src="/shield.svg" alt="" className="mx-auto h-12 w-12" /><h1 className="mt-3 text-2xl font-bold text-white">Admin console</h1><p className="text-sm text-slate-400">WebShield AI · restricted area</p></div>
        {!configured && <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Admin is not set up yet. Add <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> to the backend environment and restart it.</p>}
        <div><label className="label" htmlFor="ae">Email</label><input id="ae" type="email" className="input" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="ap">Password</label><input id="ap" type="password" className="input" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        {err && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <Link to="/" className="block text-center text-sm text-slate-500 hover:text-slate-300">← Back to website</Link>
      </form>
    </div>
  );
}

/* ---------------- views ---------------- */
function Overview({ d, go }) {
  const k = d.kpis;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon="🔍" label="Total scans" value={k.totalScans} sub={`${k.scansToday} today`} />
        <Kpi icon="⛔" label="Dangerous" value={k.dangerous} tone="text-red-400" sub={k.totalScans ? `${Math.round((k.dangerous / k.totalScans) * 100)}% of scans` : '—'} />
        <Kpi icon="👥" label="Users" value={k.users} sub={`${k.newUsers7d} new in 7 days`} />
        <Kpi icon="✉️" label="Feedback" value={k.feedback} tone={k.feedbackUnread ? 'text-amber-400' : 'text-white'} sub={`${k.feedbackUnread} unread${k.avgRating ? ` · ★ ${k.avgRating}` : ''}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Scans, last 14 days" className="lg:col-span-2" action={<span className="flex gap-3 text-xs text-slate-400">{[['high', 'Dangerous'], ['medium', 'Suspicious'], ['low', 'Safe']].map(([x, l]) => <span key={x} className="flex items-center gap-1"><i className="h-2 w-2 rounded-full" style={{ background: LEVEL_COLORS[x] }} />{l}</span>)}</span>}><StackedBars days={d.days} /></Card>
        <Card title="Verdict split"><Donut parts={[{ label: 'Dangerous', value: k.dangerous, color: LEVEL_COLORS.high }, { label: 'Suspicious', value: k.suspicious, color: LEVEL_COLORS.medium }, { label: 'Safe', value: k.safe, color: LEVEL_COLORS.low }, { label: 'Not verified', value: k.notVerified, color: '#94a3b8' }]} /><p className="mt-4 text-xs text-slate-500">Average risk score: <b className="text-slate-300">{k.avgScore}/100</b></p></Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Latest scans" className="lg:col-span-2" action={<button onClick={() => go('scans')} className="text-sm text-emerald-400 hover:underline">View all</button>}>
          {d.recentScans.length === 0 ? <Empty>No scans yet. They appear here live as people use the website.</Empty> : (
            <ul className="divide-y divide-line">{d.recentScans.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="min-w-0"><span className="block truncate font-mono text-slate-200" title={s.url}>{s.domain}</span><span className="text-xs text-slate-500">{ago(s.createdAt)}{s.userEmail ? ` · ${s.userEmail}` : ''}{s.siteType ? ` · ${s.siteType}` : ''}</span></span><span className="flex items-center gap-2"><span className="text-xs text-slate-500">{s.score}</span><Pill level={s.level} verdict={s.verdict} /></span></li>)}</ul>)}
        </Card>
        <div className="space-y-6">
          <Card title="Most flagged websites">{d.topDomains.length === 0 ? <Empty>Nothing flagged yet.</Empty> : <ul className="space-y-2 text-sm">{d.topDomains.map((x) => <li key={x.domain} className="flex items-center justify-between gap-2"><span className="truncate font-mono text-slate-300">{x.domain}</span><span className="shrink-0 text-xs text-slate-500">{x.count}× · max {x.maxScore}</span></li>)}</ul>}</Card>
          <Card title="Top warning reasons">{d.topFactors.length === 0 ? <Empty>No data yet.</Empty> : <ul className="space-y-2 text-sm">{d.topFactors.map((x) => <li key={x.text} className="flex gap-2 text-slate-300"><b className="text-white">{x.count}</b><span className="line-clamp-2">{x.text}</span></li>)}</ul>}</Card>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Newest feedback" action={<button onClick={() => go('feedback')} className="text-sm text-emerald-400 hover:underline">Open inbox</button>}>
          {d.recentFeedback.length === 0 ? <Empty>No feedback yet.</Empty> : <ul className="space-y-3">{d.recentFeedback.map((f) => <li key={f.id} className="text-sm"><p className="text-slate-200">“{f.message.slice(0, 110)}{f.message.length > 110 ? '…' : ''}”</p><p className="text-xs text-slate-500">{f.name} · {ago(f.createdAt)}{!f.reviewed && <b className="ml-2 text-amber-400">NEW</b>}</p></li>)}</ul>}
        </Card>
        <Card title="Site types seen">{d.siteTypes.length === 0 ? <Empty>No data yet.</Empty> : <ul className="space-y-2">{d.siteTypes.map((x) => { const max = d.siteTypes[0].count; return <li key={x.label} className="text-sm"><div className="flex justify-between text-slate-300"><span>{x.label}</span><b className="text-white">{x.count}</b></div><div className="mt-1 h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${(x.count / max) * 100}%` }} /></div></li>; })}</ul>}</Card>
      </div>
    </div>
  );
}

function useList(path, tick) {
  const [data, setData] = useState(null); const [err, setErr] = useState('');
  const load = useCallback(() => adminApi(path).then((d) => { setData(d); setErr(''); }).catch((e) => setErr(e.message)), [path]);
  useEffect(() => { load(); }, [load, tick]);
  return { data, err, load, setData };
}

function Scans({ tick }) {
  const [level, setLevel] = useState(''); const [q, setQ] = useState('');
  const { data, err } = useList(`/scans?limit=200${level ? `&level=${level}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`, tick);
  return (
    <Card title={`Scan log${data ? ` (${data.total})` : ''}`} action={<div className="flex flex-wrap gap-2"><input className="input !w-48 py-1.5 text-sm" placeholder="Search domain…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      <select className="input !w-36 py-1.5 text-sm" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Verdict filter"><option value="">All verdicts</option><option value="high">Dangerous</option><option value="medium">Suspicious</option><option value="low">Safe</option></select></div>}>
      {err && <p className="text-red-300">{err}</p>}
      {data && (data.items.length === 0 ? <Empty>No scans match.</Empty> : (
        <div className="-mx-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y border-line text-xs uppercase text-slate-500"><tr><th className="px-5 py-2">Website</th><th className="px-3 py-2">Verdict</th><th className="px-3 py-2">Score</th><th className="hidden px-3 py-2 md:table-cell">Type</th><th className="hidden px-3 py-2 lg:table-cell">User</th><th className="hidden px-3 py-2 lg:table-cell">Main reason</th><th className="px-5 py-2">When</th></tr></thead>
          <tbody className="divide-y divide-line">{data.items.map((s) => <tr key={s.id} className="hover:bg-white/[0.03]"><td className="max-w-[14rem] truncate px-5 py-2.5 font-mono text-slate-200" title={s.url}>{s.domain}</td><td className="px-3 py-2.5"><Pill level={s.level} verdict={s.verdict} /></td><td className="px-3 py-2.5 text-slate-300">{s.score}</td><td className="hidden px-3 py-2.5 text-slate-400 md:table-cell">{s.siteType || '—'}</td><td className="hidden px-3 py-2.5 text-slate-400 lg:table-cell">{s.userEmail || 'guest'}</td><td className="hidden max-w-xs truncate px-3 py-2.5 text-slate-400 lg:table-cell">{s.topFactors?.[0] || '—'}</td><td className="whitespace-nowrap px-5 py-2.5 text-slate-500">{ago(s.createdAt)}</td></tr>)}</tbody></table></div>))}
    </Card>
  );
}

const FB = { idea: '💡 Idea', bug: '🐞 Bug', wrong_result: '🎯 Wrong result', praise: '👏 Praise', other: '💬 Other' };
function Feedback({ tick, onChange }) {
  const [status, setStatus] = useState('');
  const { data, err, load } = useList(`/feedback?limit=200${status ? `&status=${status}` : ''}`, tick);
  const act = async (fn) => { try { await fn(); await load(); onChange(); } catch (e) { alert(e.message); } };
  return (
    <Card title={`Feedback inbox${data ? ` (${data.total})` : ''}`} action={<div className="flex gap-1">{[['', 'All'], ['unread', 'Unread'], ['read', 'Reviewed']].map(([v, l]) => <button key={v} onClick={() => setStatus(v)} className={`rounded-full border px-3 py-1 text-xs ${status === v ? 'border-emerald-500 bg-emerald-500/10 text-white' : 'border-line text-slate-400'}`}>{l}</button>)}</div>}>
      {err && <p className="text-red-300">{err}</p>}
      {data && (data.items.length === 0 ? <Empty>No feedback here. Messages sent from the Feedback page arrive instantly.</Empty> : (
        <ul className="space-y-3">{data.items.map((f) => (
          <li key={f.id} className={`rounded-xl border p-4 ${f.reviewed ? 'border-line' : 'border-amber-500/40 bg-amber-500/5'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2 text-sm"><b className="text-white">{f.name}</b><a href={`mailto:${f.email}`} className="text-emerald-400 hover:underline">{f.email}</a><span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-slate-300">{FB[f.type] || FB.other}</span>{f.rating ? <span className="text-amber-400" title={`${f.rating}/5`}>{'★'.repeat(f.rating)}<span className="text-slate-600">{'★'.repeat(5 - f.rating)}</span></span> : null}{f.userEmail && <span className="text-xs text-slate-500">signed in</span>}</div><span className="text-xs text-slate-500">{new Date(f.createdAt).toLocaleString()}</span></div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{f.message}</p>
            <div className="mt-3 flex gap-2 text-xs"><button onClick={() => act(() => adminApi(`/feedback/${f.id}`, { method: 'PATCH', body: { reviewed: !f.reviewed } }))} className="btn-ghost !py-1 text-xs">{f.reviewed ? 'Mark unread' : '✓ Mark reviewed'}</button><a href={`mailto:${f.email}?subject=${encodeURIComponent('Re: your WebShield AI feedback')}`} className="btn-ghost !py-1 text-xs">Reply</a><button onClick={() => window.confirm('Delete this feedback?') && act(() => adminApi(`/feedback/${f.id}`, { method: 'DELETE' }))} className="btn-ghost !py-1 text-xs text-red-300">Delete</button></div>
          </li>))}</ul>))}
    </Card>
  );
}

function Reports({ tick, onChange }) {
  const [status, setStatus] = useState('');
  const { data, err, load } = useList(`/reports?limit=200${status ? `&status=${status}` : ''}`, tick);
  const act = async (fn) => { try { await fn(); await load(); onChange(); } catch (e) { alert(e.message); } };
  return (
    <Card title={`Scam reports${data ? ` (${data.total})` : ''}`} action={<div className="flex gap-1">{[['', 'All'], ['pending', 'Pending'], ['verified', 'Verified']].map(([v, l]) => <button key={v} onClick={() => setStatus(v)} className={`rounded-full border px-3 py-1 text-xs ${status === v ? 'border-emerald-500 bg-emerald-500/10 text-white' : 'border-line text-slate-400'}`}>{l}</button>)}</div>}>
      <p className="mb-3 text-xs text-slate-500">Only verified reports add points to a website's risk score.</p>
      {err && <p className="text-red-300">{err}</p>}
      {data && (data.items.length === 0 ? <Empty>No reports yet.</Empty> : (
        <ul className="space-y-3">{data.items.map((r) => (
          <li key={r.id} className="rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2 text-sm"><b className="break-all font-mono text-white">{r.domain}</b><span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-slate-300">{r.category}</span>{r.targetedBrand && <span className="text-xs text-slate-400">targets {r.targetedBrand}</span>}<span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.verified ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>{r.verified ? 'Verified' : 'Pending'}</span></div><span className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString()}</span></div>
            <p className="mt-2 break-all text-xs text-slate-500">{r.url}</p>
            {r.description && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{r.description}</p>}
            {r.proofUrl && <a href={r.proofUrl} target="_blank" rel="noreferrer noopener" className="mt-1 inline-block text-xs text-emerald-400 hover:underline">Proof link ↗</a>}
            <div className="mt-3 flex gap-2"><button onClick={() => act(() => adminApi(`/reports/${r.id}`, { method: 'PATCH', body: { verified: !r.verified } }))} className="btn-ghost !py-1 text-xs">{r.verified ? 'Unverify' : '✓ Verify'}</button><button onClick={() => window.confirm('Delete this report?') && act(() => adminApi(`/reports/${r.id}`, { method: 'DELETE' }))} className="btn-ghost !py-1 text-xs text-red-300">Delete</button></div>
          </li>))}</ul>))}
    </Card>
  );
}

function Users({ tick }) {
  const { data, err } = useList('/users', tick);
  return (
    <Card title={`Users${data ? ` (${data.total})` : ''}`}>
      {err && <p className="text-red-300">{err}</p>}
      {data && (data.items.length === 0 ? <Empty>No one has signed in yet.</Empty> : (
        <div className="-mx-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y border-line text-xs uppercase text-slate-500"><tr><th className="px-5 py-2">User</th><th className="px-3 py-2">Sign-in</th><th className="px-3 py-2">Scans</th><th className="hidden px-3 py-2 sm:table-cell">Logins</th><th className="px-5 py-2">Last seen</th></tr></thead>
          <tbody className="divide-y divide-line">{data.items.map((u) => <tr key={u.id}><td className="px-5 py-2.5"><div className="flex items-center gap-3">{u.picture ? <img src={u.picture} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full" /> : <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-xs font-bold text-on-accent">{(u.name || '?')[0].toUpperCase()}</span>}<div><p className="text-slate-200">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div></div></td><td className="px-3 py-2.5 text-slate-400">{u.provider}</td><td className="px-3 py-2.5 text-slate-300">{u.scans}</td><td className="hidden px-3 py-2.5 text-slate-400 sm:table-cell">{u.logins || 1}</td><td className="px-5 py-2.5 text-slate-500">{u.lastLogin ? ago(u.lastLogin) : '—'}</td></tr>)}</tbody></table></div>))}
    </Card>
  );
}

function System({ d }) {
  const s = d.system; const up = s.uptimeSec;
  const rows = [['Storage', s.storage === 'mongodb' ? 'MongoDB (permanent)' : 'File store (resets on free hosting restarts, add MONGO_URI for permanent data)', s.storage === 'mongodb'], ['AI model service', s.services.ml ? 'Connected' : 'Not reachable (rule-based checks still work)', s.services.ml], ['Google Safe Browsing', s.services.safeBrowsing ? 'Key set' : 'No key', s.services.safeBrowsing], ['VirusTotal', s.services.virusTotal ? 'Key set' : 'No key', s.services.virusTotal], ['Gemini AI assistant', s.services.gemini ? 'Enabled' : 'Off (knowledge-base answers)', s.services.gemini], ['Google sign-in', s.services.googleLogin ? 'Configured' : 'Not configured (quick sign-in shown)', s.services.googleLogin]];
  return (
    <div className="space-y-6">
      <Card title="Services"><ul className="divide-y divide-line">{rows.map(([n, t, ok]) => <li key={n} className="flex items-center justify-between gap-4 py-3 text-sm"><span className="text-slate-300">{n}</span><span className="flex items-center gap-2 text-right text-slate-400"><i className={`h-2.5 w-2.5 shrink-0 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />{t}</span></li>)}</ul></Card>
      <Card title="Server"><dl className="grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-slate-500">Uptime</dt><dd className="text-white">{Math.floor(up / 3600)}h {Math.floor((up % 3600) / 60)}m</dd></div><div><dt className="text-slate-500">Node</dt><dd className="text-white">{s.node}</dd></div><div><dt className="text-slate-500">Server time</dt><dd className="text-white">{new Date(s.serverTime).toLocaleString()}</dd></div></dl></Card>
      <Card title="Export data"><div className="flex flex-wrap gap-2">{['scans', 'feedback', 'reports', 'users'].map((t) => <button key={t} onClick={async () => { try { const b = await adminApi(`/export/${t}`, { raw: true }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `webshield-${t}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } catch (e) { alert(e.message); } }} className="btn-ghost py-2 text-sm">⬇ {t}.csv</button>)}</div></Card>
    </div>
  );
}

/* ---------------- shell ---------------- */
export default function AdminPage() {
  const [authed, setAuthed] = useState(!!getAdminToken());
  const [email, setEmail] = useState('');
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const [updated, setUpdated] = useState(null);
  const [live, setLive] = useState(true);
  const timer = useRef();

  const signOut = useCallback(() => { setAdminToken(''); setAuthed(false); setOverview(null); }, []);
  const refresh = useCallback(async () => {
    try { setOverview(await adminApi('/overview')); setErr(''); setUpdated(new Date()); setTick((t) => t + 1); }
    catch (e) { if (e.status === 401) signOut(); else setErr(e.message); }
  }, [signOut]);

  useEffect(() => { if (authed) refresh(); }, [authed, refresh]);
  useEffect(() => { clearInterval(timer.current); if (authed && live) timer.current = setInterval(() => !document.hidden && refresh(), 15000); return () => clearInterval(timer.current); }, [authed, live, refresh]);

  if (!authed) return <Login onDone={(e) => { setEmail(e); setAuthed(true); }} />;
  const unread = overview?.kpis.feedbackUnread || 0; const pending = overview?.kpis.reportsPending || 0;
  const badge = { feedback: unread, reports: pending };

  return (
    <div className="mx-auto flex min-h-screen max-w-[88rem]">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-panel/70 p-4 backdrop-blur lg:flex">
        <Link to="/" className="flex items-center gap-2.5 px-2 py-2 font-bold text-white"><img src="/shield.svg" alt="" className="h-8 w-8" /><span>WebShield <span className="text-emerald-400">Admin</span></span></Link>
        <nav className="mt-6 flex-1 space-y-1" aria-label="Admin sections">
          {TABS.map(([id, ic, l]) => <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className="menu-item w-full"><span className="menu-ico">{ic}</span>{l}{badge[id] > 0 && <span className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-900">{badge[id]}</span>}</button>)}
        </nav>
        <div className="space-y-2 border-t border-line pt-4 text-sm"><Link to="/" className="menu-item w-full">🌐 View website</Link><button onClick={signOut} className="menu-item w-full text-red-300">↪ Sign out</button></div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-ink/80 px-4 py-3 backdrop-blur sm:px-6">
          <div><h1 className="text-xl font-bold text-white">{TABS.find((t) => t[0] === tab)[2]}</h1><p className="text-xs text-slate-500">Signed in as {email || 'admin'} · {updated ? `updated ${updated.toLocaleTimeString()}` : 'loading…'}</p></div>
          <div className="flex items-center gap-2">
            <button onClick={() => setLive((l) => !l)} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${live ? 'border-emerald-500/40 text-emerald-300' : 'border-line text-slate-400'}`} aria-pressed={live}><i className={`h-2 w-2 rounded-full ${live ? 'live-dot bg-emerald-400' : 'bg-slate-500'}`} />{live ? 'Live' : 'Paused'}</button>
            <button onClick={refresh} className="btn-ghost !py-1.5 text-sm">↻ Refresh</button>
            <button onClick={signOut} className="btn-ghost !py-1.5 text-sm lg:hidden">Sign out</button>
          </div>
        </header>
        <nav className="nav-scroll flex gap-1.5 overflow-x-auto px-4 py-2 lg:hidden" aria-label="Admin sections">
          {TABS.map(([id, ic, l]) => <button key={id} onClick={() => setTab(id)} className={`shrink-0 rounded-full border px-3.5 py-1 text-xs ${tab === id ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line text-slate-400'}`}>{ic} {l}{badge[id] > 0 ? ` (${badge[id]})` : ''}</button>)}
        </nav>

        <main className="space-y-6 p-4 sm:p-6">
          {err && <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
          {!overview && !err && <p className="animate-pulse text-slate-500">Loading dashboard…</p>}
          {overview && tab === 'overview' && <Overview d={overview} go={setTab} />}
          {overview && tab === 'scans' && <Scans tick={tick} />}
          {overview && tab === 'feedback' && <Feedback tick={tick} onChange={refresh} />}
          {overview && tab === 'reports' && <Reports tick={tick} onChange={refresh} />}
          {overview && tab === 'users' && <Users tick={tick} />}
          {overview && tab === 'system' && <System d={overview} />}
        </main>
      </div>
    </div>
  );
}
