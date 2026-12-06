import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useHistory from '../lib/useHistory.js';
import { clearLocalHistory } from '../lib/localHistory.js';
import { useProfile, saveEdits, resetEdits } from '../lib/profileStore.js';

const COLORS = { high: '#f87171', medium: '#fbbf24', low: '#34d399' };
const VERDICT = { high: ['Dangerous', 'bg-red-500/15 text-red-400'], medium: ['Suspicious', 'bg-amber-500/15 text-amber-400'], low: ['Safe', 'bg-emerald-500/15 text-emerald-400'] };
const NAME_MAX = 40;
const BIO_MAX = 160;

const initials = (n = '') => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
const ago = (iso) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

function useCountUp(target, ms = 700) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(target); return undefined; }
    let raf; const t0 = performance.now();
    const tick = (t) => { const p = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Avatar({ name, picture, size = 'h-24 w-24 text-3xl', ring = true }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [picture]);
  const base = `${size} shrink-0 rounded-full ${ring ? 'ring-4 ring-[#0b1220]' : ''}`;
  return picture && !broken
    ? <img src={picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`${base} object-cover`} />
    : <span className={`${base} grid place-items-center font-bold text-slate-900`} style={{ background: 'linear-gradient(135deg,#34d399,#22d3ee)' }}>{initials(name)}</span>;
}

function Stat({ icon, label, value, tone = 'text-white', sub }) {
  const n = useCountUp(value);
  return (
    <div className="card p-4 transition hover:-translate-y-0.5 hover:border-emerald-500/30">
      <div className="flex items-center justify-between"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><span aria-hidden="true">{icon}</span></div>
      <p className={`mt-2 text-3xl font-bold tabular-nums ${tone}`}>{n}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

// Crops the chosen image to a square and shrinks it so it fits in browser storage.
function fileToAvatar(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('That image is too large. Choose one under 8 MB.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 256; const c = document.createElement('canvas'); c.width = c.height = size;
      const side = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
    img.src = url;
  });
}

function EditDialog({ profile, onClose, onSave, onReset }) {
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio);
  const [picture, setPicture] = useState(profile.picture);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const nameRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);

  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true); setErr('');
    try { setPicture(await fileToAvatar(f)); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  const submit = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) return setErr('Please enter a name with at least 2 characters.');
    try { onSave({ name: n, bio: bio.trim(), picture }); } catch (x) { setErr(x.message); }
  };

  const dirty = name.trim() !== profile.name || bio.trim() !== profile.bio || picture !== profile.picture;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label="Edit profile" className="card w-full max-w-md space-y-5 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Edit profile</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full px-2 py-1 text-slate-500 hover:bg-white/5 hover:text-white">✕</button>
        </div>

        <div className="flex items-center gap-4">
          <Avatar name={name} picture={picture} size="h-20 w-20 text-2xl" ring={false} />
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn-ghost !py-1.5 text-sm">{busy ? 'Processing…' : 'Upload photo'}</button>
              {picture && <button type="button" onClick={() => setPicture('')} className="btn-ghost !py-1.5 text-sm text-red-300">Remove</button>}
            </div>
            <p className="text-xs text-slate-500">PNG or JPG. It is cropped to a square.</p>
            <input ref={fileRef} type="file" accept="image/*" onChange={pick} className="hidden" />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="pn">Display name</label>
          <input id="pn" ref={nameRef} className="input" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          <p className="mt-1 text-right text-xs text-slate-500">{name.length}/{NAME_MAX}</p>
        </div>
        <div>
          <label className="label" htmlFor="pb">About you <span className="text-slate-500">(optional)</span></label>
          <textarea id="pb" className="input min-h-24" maxLength={BIO_MAX} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="e.g. Student exploring cybersecurity" />
          <p className="mt-1 text-right text-xs text-slate-500">{bio.length}/{BIO_MAX}</p>
        </div>
        <div>
          <label className="label" htmlFor="pe">Email</label>
          <input id="pe" className="input opacity-60" value={profile.email || ''} disabled readOnly />
          <p className="mt-1 text-xs text-slate-500">Your email comes from your sign-in and can't be changed here.</p>
        </div>

        {err && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onReset} className="text-sm text-slate-500 hover:text-slate-300">Reset to account details</button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost !py-2 text-sm">Cancel</button>
            <button className="btn-primary !py-2 text-sm" disabled={!dirty || busy}>Save changes</button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  const { user, profile, signOut, openLogin } = useProfile();
  const { rows: all, local, refresh } = useHistory();
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => { if (user) refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t); }, [toast]);

  const stats = useMemo(() => {
    const c = { high: 0, medium: 0, low: 0 };
    all.forEach((r) => { if (c[r.level] !== undefined) c[r.level] += 1; });
    const total = all.length;
    const safePct = total ? Math.round((c.low / total) * 100) : 0;
    return { ...c, total, safePct };
  }, [all]);

  const memberSince = useMemo(() => {
    try { const j = localStorage.getItem('ws:joined'); return j ? new Date(j).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : ''; } catch { return ''; }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md pt-10">
        <div className="card p-8 text-center">
          <div className="text-4xl" aria-hidden="true">👤</div>
          <h1 className="mt-3 text-2xl font-bold text-white">Sign in to see your profile</h1>
          <p className="mt-2 text-slate-400">Create your WebShield profile to keep your history, stats and settings in one place.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button onClick={openLogin} className="btn-primary py-2.5 text-sm">Sign in</button>
            <Link to="/" className="btn-ghost py-2.5 text-sm">Scan a website</Link>
          </div>
        </div>
      </div>
    );
  }

  const save = (edits) => { saveEdits(user, edits); setEditing(false); setToast('Profile updated'); };
  const reset = () => { if (window.confirm('Reset your name, bio and photo to your account details?')) { resetEdits(user); setEditing(false); setToast('Profile reset'); } };
  const recent = all.slice(0, 5);
  const bar = (k) => (stats.total ? (stats[k] / stats.total) * 100 : 0);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <section className="card overflow-hidden p-0">
        <div className="h-32 sm:h-40" style={{ background: 'radial-gradient(120% 140% at 0% 0%, rgba(52,211,153,.45), transparent 55%), radial-gradient(100% 120% at 100% 0%, rgba(34,211,238,.35), transparent 55%), linear-gradient(135deg,#0f2a2e,#0b1220)' }} />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
            <Avatar name={profile.name} picture={profile.picture} size="h-24 w-24 text-3xl sm:h-28 sm:w-28" />
            <div className="flex gap-2">
              <button onClick={() => setEditing(true)} className="btn-primary !py-2 text-sm">✎ Edit profile</button>
              <button onClick={signOut} className="btn-ghost !py-2 text-sm">Sign out</button>
            </div>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-white sm:text-3xl">{profile.name}</h1>
          <p className="text-sm text-slate-400">{profile.email}</p>
          {profile.bio
            ? <p className="mt-3 max-w-xl text-slate-300">{profile.bio}</p>
            : <button onClick={() => setEditing(true)} className="mt-3 text-sm text-emerald-400 hover:underline">+ Add a short bio</button>}
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {profile.provider && <span className="rounded-full bg-white/5 px-3 py-1 text-slate-300">Signed in with {profile.provider}</span>}
            {memberSince && <span className="rounded-full bg-white/5 px-3 py-1 text-slate-300">Member since {memberSince}</span>}
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-300">● Protected</span>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section aria-label="Your stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon="🔍" label="Total scans" value={stats.total} />
        <Stat icon="⛔" label="Dangerous" value={stats.high} tone="text-red-400" sub="Sites to avoid" />
        <Stat icon="⚠️" label="Suspicious" value={stats.medium} tone="text-amber-400" sub="Handle with care" />
        <Stat icon="✅" label="Safe" value={stats.low} tone="text-emerald-400" sub={stats.total ? `${stats.safePct}% of your scans` : undefined} />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Verdict split + recent */}
        <section className="card p-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-white">Recent activity</h2>
            <Link to="/history" className="text-sm text-emerald-400 hover:underline">View all</Link>
          </div>
          {stats.total > 0 && (
            <div className="mt-4" aria-label="Verdict split">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-white/10">
                {['high', 'medium', 'low'].map((k) => <div key={k} style={{ width: `${bar(k)}%`, background: COLORS[k] }} className="transition-all duration-700" />)}
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-400">
                {['high', 'medium', 'low'].map((k) => <span key={k} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: COLORS[k] }} />{VERDICT[k][0]} {stats[k]}</span>)}
              </div>
            </div>
          )}
          {recent.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center">
              <p className="text-slate-400">No scans yet. Check your first link to see it here.</p>
              <Link to="/" className="btn-primary mt-4 inline-block !py-2 text-sm">Scan a website</Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {recent.map((h) => {
                const v = VERDICT[h.level] || VERDICT.low;
                return (
                  <li key={h.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm text-slate-200" title={h.url}>{h.domain || h.url}</p>
                      <p className="text-xs text-slate-500">{h.createdAt ? ago(h.createdAt) : ''}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${v[1]}`}>{v[0]}{h.score != null ? ` · ${h.score}` : ''}</span>
                      {h.kind === 'url' && <Link to={`/scan?url=${encodeURIComponent(h.url)}`} className="text-xs text-emerald-400 hover:underline">Rescan</Link>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Account */}
        <section className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <h2 className="font-semibold text-white">Account</h2>
            <dl className="mt-3 divide-y divide-line text-sm">
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Name</dt><dd className="truncate text-slate-200">{profile.name}</dd></div>
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Email</dt><dd className="truncate text-slate-200">{profile.email || '—'}</dd></div>
              <div className="flex justify-between gap-3 py-2.5"><dt className="text-slate-500">Sign-in</dt><dd className="text-slate-200">{profile.provider || 'Email'}</dd></div>
            </dl>
            <button onClick={() => setEditing(true)} className="btn-ghost mt-3 w-full !py-2 text-sm">Edit details</button>
          </div>

          <div className="card border-red-500/20 p-6">
            <h2 className="font-semibold text-white">Privacy</h2>
            <p className="mt-1 text-xs text-slate-500">Remove the scans saved in this browser. Your account itself is not deleted.</p>
            <button
              disabled={local.length === 0}
              onClick={() => { if (window.confirm('Clear all scans saved in this browser?')) { clearLocalHistory(); refresh(); setToast('History cleared'); } }}
              className="btn-ghost mt-3 w-full !py-2 text-sm text-red-300 disabled:opacity-40"
            >Clear local scan history</button>
          </div>
        </section>
      </div>

      {editing && <EditDialog profile={profile} onClose={() => setEditing(false)} onSave={save} onReset={reset} />}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[110] flex justify-center px-4">
        {toast && <p className="pointer-events-auto rounded-full border border-emerald-500/40 bg-[#0b1f1a] px-5 py-2.5 text-sm font-medium text-emerald-300 shadow-xl">✓ {toast}</p>}
      </div>
    </div>
  );
}