import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings, FONT_OPTIONS, SIZE_OPTIONS } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getLocalHistory } from '../lib/localHistory.js';

/* ---------- small building blocks ---------- */
const ICONS = {
  appearance: 'M12 3a9 9 0 1 0 9 9c0-.5-.4-.9-.9-.9a5 5 0 0 1-5-5c0-.5-.4-.9-.9-.9L12 3z',
  text: 'M4 7V5h16v2M9 19h6M12 5v14',
  scanning: 'M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3zM9 12l2 2 4-4',
  data: 'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  about: 'M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  search: 'M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z',
  check: 'M5 12.5l4.5 4.5L19 7.5'
};
const TABS = [
  { id: 'appearance', label: 'Appearance', hint: 'Theme and look' },
  { id: 'text', label: 'Text & motion', hint: 'Font, size, animations' },
  { id: 'scanning', label: 'Scanning & AI', hint: 'Results and assistant' },
  { id: 'data', label: 'Data & privacy', hint: 'Export or clear' },
  { id: 'about', label: 'About', hint: 'Version and help' }
];

function Icon({ name, className = 'h-[18px] w-[18px]' }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}

function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 ${checked ? 'bg-emerald-500' : 'bg-line'}`}>
      <span className={`absolute left-1 top-1 h-5 w-5 rounded-full shadow transition-transform duration-200 ${checked ? 'translate-x-5' : ''}`} style={{ background: '#fff' }} />
    </button>
  );
}

// A setting row: text on the left, control on the right (or below for wide controls).
function Row({ title, desc, tab, showTab, children, stacked = false }) {
  return (
    <div className={`py-5 first:pt-0 last:pb-0 ${stacked ? '' : 'flex items-center justify-between gap-6'}`}>
      <div className={stacked ? 'mb-3' : 'min-w-0'}>
        <p className="flex items-center gap-2 font-medium text-slate-100">{title}
          {showTab && <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-normal uppercase tracking-wide text-slate-400">{tab}</span>}
        </p>
        {desc && <p className="mt-0.5 text-sm text-slate-500">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

function ThemePreview({ mode }) {
  const pane = (bg, bar, line, accent) => (
    <div className="h-full w-full p-2.5" style={{ background: bg }}>
      <div className="h-1.5 w-8 rounded" style={{ background: accent }} />
      <div className="mt-2 h-1.5 w-full rounded" style={{ background: bar }} />
      <div className="mt-1 h-1.5 w-2/3 rounded" style={{ background: bar }} />
      <div className="mt-2.5 h-4 w-full rounded" style={{ background: line }} />
    </div>
  );
  const light = pane('#f4f6fb', '#cbd5e1', '#e2e8f0', '#10b981');
  const dark = pane('#0b1220', '#334155', '#1e293b', '#34d399');
  if (mode === 'light') return light;
  if (mode === 'dark') return dark;
  return <div className="flex h-full w-full"><div className="w-1/2 overflow-hidden">{light}</div><div className="w-1/2 overflow-hidden"><div className="-ml-[100%] h-full w-[200%]">{dark}</div></div></div>;
}

// Live preview: real app styles, so it follows the chosen theme, font and size instantly.
function LivePreview() {
  return (
    <aside aria-label="Live preview" className="card overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Live preview</p>
        <span className="flex gap-1" aria-hidden="true"><i className="h-2 w-2 rounded-full bg-red-400/70" /><i className="h-2 w-2 rounded-full bg-amber-400/70" /><i className="h-2 w-2 rounded-full bg-emerald-400/70" /></span>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-ink px-3 py-2 text-sm text-slate-400"><Icon name="search" className="h-4 w-4" />sbi-kyc-update.in</div>
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
          <div className="flex items-center justify-between"><span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">High risk</span><span className="text-2xl font-bold text-white">82<span className="text-sm text-slate-500">/100</span></span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[82%] rounded-full bg-gradient-to-r from-amber-400 to-red-500" /></div>
          <p className="mt-3 text-sm font-semibold text-white">Is this link safe to open?</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">The domain is new and copies a bank name. Do not enter passwords, OTPs or card details.</p>
        </div>
        <div className="flex gap-2"><span className="rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-on-accent">Scan for free</span><span className="rounded-full border border-line px-3 py-1.5 text-xs text-slate-300">Report a scam</span></div>
      </div>
    </aside>
  );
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

/* ---------- page ---------- */
export default function SettingsPage() {
  const { settings, resolvedTheme, updateSetting, resetSettings } = useSettings();
  const { user, signOut, openLogin } = useAuth();
  const initialTab = () => { const h = window.location.hash.slice(1); return TABS.some((t) => t.id === h) ? h : 'appearance'; };
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [scanTotal, setScanTotal] = useState(0);
  const timer = useRef(null);
  const systemMode = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

  useEffect(() => { setScanTotal(getLocalHistory().length); }, []);
  const say = (msg = 'Saved') => { setToast(msg); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 1600); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (k, v) => { updateSetting(k, v); say(); };
  const pick = (id) => { setTab(id); setQuery(''); try { window.history.replaceState(null, '', `#${id}`); } catch { /* ignore */ } window.scrollTo({ top: 0, behavior: 'instant' }); };

  const clearData = () => {
    if (!window.confirm('Clear all WebShield data saved in this browser (settings, history and last scan)?')) return;
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('ws:')).forEach((k) => localStorage.removeItem(k));
      Object.keys(sessionStorage).filter((k) => k.startsWith('ws:')).forEach((k) => sessionStorage.removeItem(k));
    } catch { /* ignore */ }
    resetSettings(); setScanTotal(0); say('All saved data cleared');
  };
  const exportData = () => { downloadJson('webshield-data.json', { exportedAt: new Date().toISOString(), settings, history: getLocalHistory() }); say('Data downloaded'); };

  // Every setting is described once here, so the same rows serve the tabs and the search.
  const items = useMemo(() => [
    { id: 'theme', tab: 'appearance', title: 'Theme', desc: `Showing the ${resolvedTheme} theme right now.`, keys: 'theme dark light system color mode night', stacked: true,
      body: (
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => {
            const on = settings.theme === t.value;
            return (
              <button key={t.value} role="radio" aria-checked={on} onClick={() => change('theme', t.value)}
                className={`rounded-2xl border p-3 text-left transition ${on ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30' : 'border-line hover:border-slate-500/60 hover:bg-white/5'}`}>
                <div className="h-16 overflow-hidden rounded-xl border border-black/10"><ThemePreview mode={t.value} /></div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="min-w-0"><span className="block text-sm font-semibold text-white">{t.label}</span><span className="block truncate text-xs text-slate-500">{t.value === 'system' ? `Following device: ${systemMode}` : t.desc}</span></span>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${on ? 'border-emerald-500 bg-emerald-500 text-slate-900' : 'border-line text-transparent'}`}><Icon name="check" className="h-3 w-3" /></span>
                </div>
              </button>
            );
          })}
        </div>) },
    { id: 'font', tab: 'text', title: 'Font', desc: 'Applies to every page, reports and the assistant.', keys: 'font typeface serif mono readable rounded dyslexia', stacked: true,
      body: (
        <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Font">
          {FONT_OPTIONS.map((f) => {
            const on = settings.fontFamily === f.value;
            return (
              <button key={f.value} role="radio" aria-checked={on} onClick={() => change('fontFamily', f.value)}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${on ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30' : 'border-line hover:bg-white/5'}`}>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg ${on ? 'bg-emerald-400/20 text-emerald-300' : 'bg-white/5 text-white'}`} style={{ fontFamily: f.css }}>Aa</span>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white" style={{ fontFamily: f.css }}>{f.label}</span><span className="block truncate text-xs text-slate-500">{f.desc}</span></span>
              </button>
            );
          })}
        </div>) },
    { id: 'size', tab: 'text', title: 'Text size', desc: 'Makes everything larger or smaller.', keys: 'text size font larger smaller zoom accessibility', stacked: true,
      body: (
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white/5 p-1" role="radiogroup" aria-label="Text size">
          {SIZE_OPTIONS.map((z, i) => {
            const on = settings.fontSize === z.value;
            return (
              <button key={z.value} role="radio" aria-checked={on} onClick={() => change('fontSize', z.value)}
                className={`rounded-xl py-2.5 text-center transition ${on ? 'bg-emerald-500 text-on-accent shadow' : 'text-slate-400 hover:text-white'}`}>
                <span className="block font-semibold leading-none" style={{ fontSize: `${12 + i * 3}px` }}>A</span>
                <span className="mt-1 block text-[11px]">{z.label}</span>
              </button>
            );
          })}
        </div>) },
    { id: 'motion', tab: 'text', title: 'Reduce motion', desc: 'Turn off animations and transitions everywhere.', keys: 'motion animation transitions reduce accessibility',
      body: <Switch checked={settings.reduceMotion} onChange={(v) => change('reduceMotion', v)} label="Reduce motion" /> },
    { id: 'tech', tab: 'scanning', title: 'Show technical details', desc: 'Open the raw technical data under every scan result.', keys: 'technical details raw data scan result',
      body: <Switch checked={settings.showTechnicalDetails} onChange={(v) => change('showTechnicalDetails', v)} label="Show technical details" /> },
    { id: 'share', tab: 'scanning', title: 'Share latest scan with ShieldSense', desc: 'Lets the assistant explain your last result. Turn off to keep chats separate.', keys: 'share scan assistant shieldsense ai chat privacy',
      body: <Switch checked={settings.shareScanWithAssistant} label="Share latest scan with ShieldSense"
        onChange={(v) => { change('shareScanWithAssistant', v); if (!v) { try { sessionStorage.removeItem('ws:lastScan'); } catch { /* ignore */ } } }} /> },
    { id: 'export', tab: 'data', title: 'Export my data', desc: 'Download your settings and scan history as a file.', keys: 'export download data backup history json',
      body: <button onClick={exportData} className="btn-ghost shrink-0">⬇ Export</button> },
    { id: 'reset', tab: 'data', title: 'Reset settings', desc: 'Put every setting back to its default.', keys: 'reset defaults restore settings',
      body: <button onClick={() => { resetSettings(); say('Settings reset'); }} className="btn-ghost shrink-0">Reset</button> }
  ], [settings, resolvedTheme, systemMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = query.trim().toLowerCase();
  const results = q ? items.filter((i) => `${i.title} ${i.desc} ${i.keys} ${i.tab}`.toLowerCase().includes(q)) : [];
  const tabItems = (id) => items.filter((i) => i.tab === id);
  const current = TABS.find((t) => t.id === tab);
  const showPreview = !q && (tab === 'appearance' || tab === 'text');
  const initials = (user?.name || user?.email || '?').trim().slice(0, 1).toUpperCase();

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-bold text-white">Settings</h1><p className="mt-1 text-slate-400">Changes save automatically in this browser.</p></div>
        <label className="relative block w-full sm:w-72">
          <span className="sr-only">Search settings</span>
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"><Icon name="search" /></span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search settings…" className="input !pl-10" />
        </label>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* Rail */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card flex items-center gap-3 p-4">
            {user?.picture
              ? <img src={user.picture} alt="" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover" />
              : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 font-bold text-slate-900">{initials}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user ? user.name || 'Signed in' : 'Guest'}</p>
              <p className="truncate text-xs text-slate-500">{user ? user.email : 'Not signed in'}</p>
            </div>
            {user
              ? <button onClick={signOut} className="rounded-lg border border-line px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-white/5">Sign out</button>
              : <button onClick={openLogin} className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-on-accent transition hover:bg-emerald-400">Sign in</button>}
          </div>

          <nav aria-label="Settings sections" className="menu-scroll flex gap-2 overflow-x-auto lg:block lg:space-y-1 lg:overflow-visible" style={{ maxHeight: 'none' }}>
            {TABS.map((t) => {
              const on = !q && tab === t.id;
              return (
                <button key={t.id} onClick={() => pick(t.id)} aria-current={on ? 'page' : undefined}
                  className={`group flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition lg:w-full ${on ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-400/25' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                  <span className={`grid h-8 w-8 place-items-center rounded-lg ${on ? 'bg-emerald-400/15' : 'bg-white/5'}`}><Icon name={t.id} /></span>
                  <span className="min-w-0"><span className="block whitespace-nowrap text-sm font-medium">{t.label}</span><span className="hidden truncate text-[11px] opacity-70 lg:block">{t.hint}</span></span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content */}
        <div className="min-w-0">
          <div className={showPreview ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]' : ''}>
            <div key={q ? 'search' : tab} className="page-in space-y-5">
              {q ? (
                <section className="card p-6">
                  <h2 className="text-lg font-semibold text-white">{results.length} result{results.length === 1 ? '' : 's'} for “{query}”</h2>
                  <div className="mt-5 divide-y divide-line">
                    {results.map((i) => <Row key={i.id} title={i.title} desc={i.desc} tab={TABS.find((t) => t.id === i.tab).label} showTab stacked={i.stacked}>{i.body}</Row>)}
                    {!results.length && <p className="py-6 text-center text-sm text-slate-500">Nothing matches. Try “theme”, “font” or “export”.</p>}
                  </div>
                </section>
              ) : tab === 'about' ? (
                <section className="card p-6">
                  <div className="flex items-center gap-4"><img src="/shield.svg" alt="" className="h-12 w-12" /><div><h2 className="text-xl font-semibold text-white">WebShield AI</h2><p className="text-sm text-slate-500">Version 3.0</p></div></div>
                  <p className="mt-5 text-sm leading-relaxed text-slate-400">Checks websites using an AI model, threat databases, SSL, domain age and live page analysis, then explains the result in plain language.</p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4"><p className="text-xs text-slate-500">Lost money to a scam?</p><p className="mt-1 text-sm text-slate-300">Call <b className="text-white">1930</b> or visit <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">cybercrime.gov.in</a></p></div>
                    <Link to="/feedback" className="rounded-2xl border border-line bg-ink p-4 transition hover:border-emerald-500/50"><p className="text-xs text-slate-500">Got an idea or found a problem?</p><p className="mt-1 text-sm font-medium text-emerald-400">Send feedback →</p></Link>
                  </div>
                </section>
              ) : (
                <>
                  <section className="card p-6">
                    <div className="mb-5 flex items-center gap-3 border-b border-line pb-5">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400/10 text-emerald-400 ring-1 ring-emerald-400/20"><Icon name={tab} className="h-5 w-5" /></span>
                      <div><h2 className="text-lg font-semibold text-white">{current.label}</h2><p className="text-sm text-slate-500">{current.hint}</p></div>
                    </div>
                    <div className="divide-y divide-line">
                      {tabItems(tab).map((i) => <Row key={i.id} title={i.title} desc={i.desc} stacked={i.stacked}>{i.body}</Row>)}
                    </div>
                  </section>

                  {tab === 'data' && (
                    <>
                      <section className="grid gap-3 sm:grid-cols-3">
                        {[['Scans saved here', scanTotal], ['Theme', settings.theme], ['Account', user ? 'Signed in' : 'Guest']].map(([k, v]) => (
                          <div key={k} className="card p-4"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 text-xl font-semibold capitalize text-white">{v}</p></div>
                        ))}
                      </section>
                      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
                        <div><p className="font-medium text-red-300">Danger zone: clear all saved data</p><p className="text-sm text-slate-500">Removes settings, local history and the last scan from this browser. Server history is not affected.</p></div>
                        <button onClick={clearData} className="rounded-xl border border-red-500/40 px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/10">Clear data</button>
                      </section>
                    </>
                  )}
                </>
              )}
            </div>
            {showPreview && <div className="xl:sticky xl:top-24 xl:self-start"><LivePreview /></div>}
          </div>
        </div>
      </div>

      <div role="status" aria-live="polite" className={`pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 transition-all duration-300 ${toast ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
        <span className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-panel px-4 py-2 text-sm text-emerald-300 shadow-xl"><Icon name="check" className="h-4 w-4" />{toast || 'Saved'}</span>
      </div>
    </div>
  );
}