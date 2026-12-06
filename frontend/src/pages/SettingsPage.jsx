import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings, FONT_OPTIONS, SIZE_OPTIONS } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getLocalHistory } from '../lib/localHistory.js';

const NAV = [
  { id: 'appearance', label: 'Appearance', icon: 'M12 3a9 9 0 1 0 9 9c0-.5-.4-.9-.9-.9a5 5 0 0 1-5-5c0-.5-.4-.9-.9-.9L12 3z' },
  { id: 'text', label: 'Text & motion', icon: 'M4 7V5h16v2M9 19h6M12 5v14' },
  { id: 'scanning', label: 'Scanning & AI', icon: 'M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3zM9 12l2 2 4-4' },
  { id: 'data', label: 'Data & privacy', icon: 'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' },
  { id: 'about', label: 'About', icon: 'M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z' }
];

function Icon({ d, className = 'h-5 w-5' }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

function Section({ id, icon, title, desc, children }) {
  return (
    <section id={id} className="card scroll-mt-28 overflow-hidden p-0">
      <header className="flex items-start gap-3.5 border-b border-line px-6 py-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-emerald-400 ring-1 ring-emerald-400/20"><Icon d={icon} /></span>
        <div><h2 className="text-lg font-semibold text-white">{title}</h2>{desc && <p className="mt-0.5 text-sm text-slate-500">{desc}</p>}</div>
      </header>
      <div className="p-6">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-5 py-4 first:pt-0 last:pb-0">
      <span><span className="block font-medium text-slate-200">{label}</span><span className="mt-0.5 block text-sm text-slate-500">{description}</span></span>
      <span className="relative shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-7 w-12 rounded-full bg-line transition-colors duration-200 peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/40" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full shadow transition-transform duration-200 peer-checked:translate-x-5" style={{ background: '#fff' }} />
      </span>
    </label>
  );
}

// Small drawn previews so each theme shows what it really looks like.
function ThemePreview({ mode }) {
  const pane = (bg, bar, line, accent) => (
    <div className="h-full w-full p-2" style={{ background: bg }}>
      <div className="h-1.5 w-8 rounded" style={{ background: accent }} />
      <div className="mt-2 h-1.5 w-full rounded" style={{ background: bar }} />
      <div className="mt-1 h-1.5 w-2/3 rounded" style={{ background: bar }} />
      <div className="mt-2 h-4 w-full rounded" style={{ background: line }} />
    </div>
  );
  const light = pane('#f4f6fb', '#cbd5e1', '#e2e8f0', '#10b981');
  const dark = pane('#0b1220', '#334155', '#1e293b', '#34d399');
  if (mode === 'light') return light;
  if (mode === 'dark') return dark;
  return <div className="flex h-full w-full"><div className="w-1/2 overflow-hidden">{light}</div><div className="w-1/2 overflow-hidden"><div className="-ml-[100%] w-[200%] h-full">{dark}</div></div></div>;
}

const THEMES = [
  { value: 'light', label: 'Light', desc: 'Bright and clean' },
  { value: 'dark', label: 'Dark', desc: 'Easy on the eyes' },
  { value: 'system', label: 'System', desc: 'Matches your device' }
];

const downloadJson = (name, data) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export default function SettingsPage() {
  const { settings, resolvedTheme, updateSetting, resetSettings } = useSettings();
  const { user, signOut, openLogin } = useAuth();
  const [notice, setNotice] = useState('');
  const systemMode = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const [active, setActive] = useState('appearance');
  const [scanTotal, setScanTotal] = useState(0);

  useEffect(() => { setScanTotal(getLocalHistory().length); }, []);
  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id);
    }, { rootMargin: '-25% 0px -60% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 2600); };
  const go = (id) => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setActive(id); };

  const clearData = () => {
    if (!window.confirm('Clear all WebShield data saved in this browser (settings, history and last scan)?')) return;
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('ws:')).forEach((k) => localStorage.removeItem(k));
      Object.keys(sessionStorage).filter((k) => k.startsWith('ws:')).forEach((k) => sessionStorage.removeItem(k));
    } catch { /* ignore */ }
    resetSettings(); setScanTotal(0);
    flash('All saved data cleared.');
  };

  const exportData = () => {
    downloadJson('webshield-data.json', { exportedAt: new Date().toISOString(), settings, history: getLocalHistory() });
    flash('Your data was downloaded.');
  };

  const initials = (user?.name || user?.email || '?').trim().slice(0, 1).toUpperCase();
  const size = SIZE_OPTIONS.findIndex((z) => z.value === settings.fontSize);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-emerald-500/15 via-transparent to-sky-500/10 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-emerald-400/20 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <h1 className="text-3xl font-bold text-white">Settings</h1>
            <p className="mt-1.5 max-w-md text-slate-400">Make WebShield look and work the way you like. Everything is saved in this browser only.</p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel/70 p-3 pr-4 backdrop-blur">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-lg font-bold text-slate-900">{initials}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user ? user.name || 'Signed in' : 'Guest'}</p>
              <p className="max-w-[12rem] truncate text-xs text-slate-500">{user ? user.email : 'Not signed in'}</p>
            </div>
            {user
              ? <button onClick={signOut} className="ml-2 rounded-lg border border-line px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/5">Sign out</button>
              : <button onClick={openLogin} className="ml-2 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-on-accent transition hover:bg-emerald-400">Sign in</button>}
          </div>
        </div>
      </div>

      {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p>}

      {/* Mobile tabs */}
      <nav aria-label="Settings sections" className="menu-scroll sticky top-16 z-20 -mx-1 flex gap-2 overflow-x-auto bg-ink/80 px-1 py-2 backdrop-blur lg:hidden">
        {NAV.map((n) => <button key={n.id} onClick={() => go(n.id)} className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs transition ${active === n.id ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' : 'border-line text-slate-400'}`}>{n.label}</button>)}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        {/* Sidebar */}
        <aside className="hidden lg:block">
          <nav aria-label="Settings sections" className="sticky top-24 space-y-1">
            {NAV.map((n) => (
              <button key={n.id} onClick={() => go(n.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${active === n.id ? 'bg-emerald-500/12 font-semibold text-emerald-300 ring-1 ring-emerald-400/25' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                <Icon d={n.icon} className="h-[18px] w-[18px]" />{n.label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 space-y-6">
          <Section id="appearance" icon={NAV[0].icon} title="Appearance" desc={`Currently showing the ${resolvedTheme} theme.`}>
            <div className="grid gap-4 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => {
                const on = settings.theme === t.value;
                return (
                  <button key={t.value} role="radio" aria-checked={on} onClick={() => updateSetting('theme', t.value)}
                    className={`group relative rounded-2xl border p-3 text-left transition ${on ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30' : 'border-line hover:border-slate-500/60 hover:bg-white/5'}`}>
                    <div className="h-20 overflow-hidden rounded-xl border border-black/10"><ThemePreview mode={t.value} /></div>
                    <div className="mt-3 flex items-center justify-between">
                      <span><span className="block text-sm font-semibold text-white">{t.label}</span><span className="block text-xs text-slate-500">{t.value === 'system' ? `Following your device: ${systemMode}` : t.desc}</span></span>
                      <span className={`grid h-5 w-5 place-items-center rounded-full border text-[11px] ${on ? 'border-emerald-500 bg-emerald-500 text-slate-900' : 'border-line text-transparent'}`}>✓</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Section>

          <Section id="text" icon={NAV[1].icon} title="Text & motion" desc="Applies to every page, including the scanner, reports and assistant.">
            <h3 className="text-sm font-semibold text-slate-300">Font</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Font">
              {FONT_OPTIONS.map((f) => {
                const on = settings.fontFamily === f.value;
                return (
                  <button key={f.value} role="radio" aria-checked={on} onClick={() => updateSetting('fontFamily', f.value)}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${on ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30' : 'border-line hover:bg-white/5'}`}>
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl ${on ? 'bg-emerald-400/20 text-emerald-300' : 'bg-white/5 text-white'}`} style={{ fontFamily: f.css }}>Aa</span>
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white" style={{ fontFamily: f.css }}>{f.label}</span><span className="block truncate text-xs text-slate-500">{f.desc}</span></span>
                  </button>
                );
              })}
            </div>

            <h3 className="mt-7 text-sm font-semibold text-slate-300">Text size</h3>
            <div className="mt-3 grid grid-cols-4 gap-1 rounded-2xl bg-white/5 p-1" role="radiogroup" aria-label="Text size">
              {SIZE_OPTIONS.map((z, i) => {
                const on = settings.fontSize === z.value;
                return (
                  <button key={z.value} role="radio" aria-checked={on} onClick={() => updateSetting('fontSize', z.value)}
                    className={`rounded-xl py-2.5 text-center transition ${on ? 'bg-emerald-500 text-on-accent shadow' : 'text-slate-400 hover:text-white'}`}>
                    <span className="block font-semibold leading-none" style={{ fontSize: `${12 + i * 3}px` }}>A</span>
                    <span className="mt-1 block text-[11px]">{z.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-500">Base size {SIZE_OPTIONS[size]?.px ?? 16}px</p>

            <div className="mt-5 rounded-2xl border border-line bg-ink p-5">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Live preview</p>
              <p className="mt-2 text-lg font-semibold text-white">Is this link safe to open?</p>
              <p className="mt-1 text-sm text-slate-400">WebShield AI checks the address, the page and threat databases, then explains the result in plain language.</p>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <Toggle label="Reduce motion" description="Turn off animations and transitions everywhere." checked={settings.reduceMotion} onChange={(v) => updateSetting('reduceMotion', v)} />
            </div>
          </Section>

          <Section id="scanning" icon={NAV[2].icon} title="Scanning & AI" desc="Control what scan results show and what ShieldSense can see.">
            <div className="divide-y divide-line">
              <Toggle label="Show technical details" description="Open the raw technical data under every scan result automatically." checked={settings.showTechnicalDetails} onChange={(v) => updateSetting('showTechnicalDetails', v)} />
              <Toggle label="Share latest scan with ShieldSense" description="Lets the assistant explain your last result. Turn off to keep chats separate."
                checked={settings.shareScanWithAssistant}
                onChange={(v) => { updateSetting('shareScanWithAssistant', v); if (!v) { try { sessionStorage.removeItem('ws:lastScan'); } catch { /* ignore */ } } }} />
            </div>
          </Section>

          <Section id="data" icon={NAV[3].icon} title="Data & privacy" desc="Your settings and history stay in this browser. Server history is not affected.">
            <div className="grid gap-3 sm:grid-cols-3">
              {[['Scans saved here', scanTotal], ['Theme', settings.theme], ['Account', user ? 'Signed in' : 'Guest']].map(([k, v]) => (
                <div key={k} className="rounded-2xl border border-line bg-ink p-4"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 text-xl font-semibold capitalize text-white">{v}</p></div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button onClick={exportData} className="btn-ghost">⬇ Export my data</button>
              <button onClick={() => { resetSettings(); flash('Settings reset to defaults.'); }} className="btn-ghost">Reset settings</button>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
              <div><p className="font-medium text-red-300">Clear all saved data</p><p className="text-sm text-slate-500">Removes settings, local history and the last scan from this browser.</p></div>
              <button onClick={clearData} className="rounded-xl border border-red-500/40 px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/10">Clear data</button>
            </div>
          </Section>

          <Section id="about" icon={NAV[4].icon} title="About WebShield AI">
            <p className="text-sm leading-relaxed text-slate-400">Checks websites using an AI model, threat databases, SSL, domain age and live page analysis, then explains the result in plain language.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-line bg-ink p-4"><p className="text-xs text-slate-500">Version</p><p className="mt-1 font-semibold text-white">3.0</p></div>
              <div className="rounded-2xl border border-line bg-ink p-4"><p className="text-xs text-slate-500">Lost money to a scam?</p><p className="mt-1 text-sm text-slate-300">Call <b className="text-white">1930</b> or visit <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">cybercrime.gov.in</a></p></div>
            </div>
            <Link to="/feedback" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-emerald-400 hover:underline">Send feedback →</Link>
          </Section>
        </div>
      </div>
    </div>
  );
}