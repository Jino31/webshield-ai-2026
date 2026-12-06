import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings, FONT_OPTIONS, SIZE_OPTIONS } from '../context/SettingsContext.jsx';

const THEMES = [
  { value: 'light', label: 'Light', icon: '☀️', desc: 'Bright background' },
  { value: 'dark', label: 'Dark', icon: '🌙', desc: 'Easy on the eyes at night' },
  { value: 'system', label: 'System', icon: '💻', desc: 'Match your device setting' }
];

function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
      <span>
        <span className="block font-medium text-slate-200">{label}</span>
        <span className="block text-sm text-slate-500">{description}</span>
      </span>
      <span className="relative mt-1 shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-6 w-11 rounded-full bg-line transition peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/40" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" style={{ background: '#fff' }} />
      </span>
    </label>
  );
}

function Section({ title, children }) {
  return (
    <section className="card p-6">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const { settings, resolvedTheme, updateSetting, resetSettings } = useSettings();
  const [notice, setNotice] = useState('');

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2500);
  };

  const clearData = () => {
    if (!window.confirm('Clear all WebShield data saved in this browser (settings and last scan)?')) return;
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('ws:')).forEach((k) => localStorage.removeItem(k));
      Object.keys(sessionStorage).filter((k) => k.startsWith('ws:')).forEach((k) => sessionStorage.removeItem(k));
    } catch { /* ignore */ }
    resetSettings();
    flash('All saved data cleared.');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="mt-2 text-slate-400">Saved in this browser only — nothing is sent to our server.</p>
      </div>

      {notice && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p>}

      <Section title="Appearance">
        <p className="mt-1 text-sm text-slate-500">Currently showing the <b>{resolvedTheme}</b> theme. You can also switch with the button in the top bar.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => {
            const active = settings.theme === t.value;
            return (
              <button
                key={t.value}
                role="radio"
                aria-checked={active}
                onClick={() => updateSetting('theme', t.value)}
                className={`rounded-xl border p-4 text-left transition ${active ? 'border-emerald-500 bg-emerald-500/10' : 'border-line hover:bg-white/5'}`}
              >
                <span className="text-2xl">{t.icon}</span>
                <span className="mt-2 block font-semibold text-white">{t.label}</span>
                <span className="block text-xs text-slate-500">{t.desc}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Text & font">
        <p className="mt-1 text-sm text-slate-500">Applies to every page of WebShield, including the scanner, reports and assistant.</p>

        <h3 className="mt-5 text-sm font-semibold text-slate-300">Font</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Font">
          {FONT_OPTIONS.map((f) => {
            const active = settings.fontFamily === f.value;
            return (
              <button
                key={f.value}
                role="radio"
                aria-checked={active}
                onClick={() => updateSetting('fontFamily', f.value)}
                className={`rounded-xl border p-4 text-left transition ${active ? 'border-emerald-500 bg-emerald-500/10' : 'border-line hover:bg-white/5'}`}
              >
                <span className="block text-2xl text-white" style={{ fontFamily: f.css }}>Aa</span>
                <span className="mt-1 block font-semibold text-white" style={{ fontFamily: f.css }}>{f.label}</span>
                <span className="block text-xs text-slate-500">{f.desc}</span>
              </button>
            );
          })}
        </div>

        <h3 className="mt-6 text-sm font-semibold text-slate-300">Text size</h3>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Text size">
          {SIZE_OPTIONS.map((z) => {
            const active = settings.fontSize === z.value;
            return (
              <button
                key={z.value}
                role="radio"
                aria-checked={active}
                onClick={() => updateSetting('fontSize', z.value)}
                className={`rounded-xl border px-4 py-2 transition ${active ? 'border-emerald-500 bg-emerald-500/10 text-white' : 'border-line text-slate-300 hover:bg-white/5'}`}
              >
                {z.label} <span className="text-xs text-slate-500">{z.px}px</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-xl border border-line bg-ink p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Preview</p>
          <p className="mt-2 font-semibold text-white">Is this link safe to open?</p>
          <p className="mt-1 text-sm text-slate-400">WebShield AI checks the address, the page and threat databases, then explains the result in plain language.</p>
        </div>

        <div className="mt-2 divide-y divide-line">
          <Toggle
            label="Reduce motion"
            description="Turn off animations and transitions everywhere."
            checked={settings.reduceMotion}
            onChange={(v) => updateSetting('reduceMotion', v)}
          />
        </div>
      </Section>

      <Section title="Scanning">
        <div className="divide-y divide-line">
          <Toggle
            label="Show technical details"
            description="Open the raw technical data under every scan result automatically."
            checked={settings.showTechnicalDetails}
            onChange={(v) => updateSetting('showTechnicalDetails', v)}
          />
          <Toggle
            label="Share scan results with ShieldSense"
            description="Let the AI assistant see your latest scan so it can explain it. Turn off to keep chats separate."
            checked={settings.shareScanWithAssistant}
            onChange={(v) => {
              updateSetting('shareScanWithAssistant', v);
              if (!v) { try { sessionStorage.removeItem('ws:lastScan'); } catch { /* ignore */ } }
            }}
          />
        </div>
      </Section>

      <Section title="Privacy & data">
        <p className="mt-1 text-sm text-slate-500">Removes your settings and last scan from this browser. Scan history on the server is not affected.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={clearData} className="btn-ghost text-red-300">Clear saved data</button>
          <button onClick={() => { resetSettings(); flash('Settings reset to defaults.'); }} className="btn-ghost">Reset settings</button>
        </div>
      </Section>

      <Section title="About">
        <div className="mt-3 space-y-2 text-sm text-slate-400">
          <p>WebShield AI v2.0 — checks websites using an AI model, threat databases, SSL, domain age and live page analysis.</p>
          <p>Lost money to a scam? Call <b className="text-slate-200">1930</b> or visit <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">cybercrime.gov.in</a>.</p>
          <p className="flex gap-4 pt-2">
            <Link to="/feedback" className="text-emerald-400 hover:underline">Send feedback</Link>
          </p>
        </div>
      </Section>
    </div>
  );
}
