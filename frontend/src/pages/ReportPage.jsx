import { useEffect, useState } from 'react';
import { api } from '../api.js';

const CATEGORIES = [
  ['phishing', 'Phishing / fake login page'],
  ['fake_store', 'Fake shopping site'],
  ['investment', 'Investment / crypto scam'],
  ['job', 'Fake job / task scam'],
  ['malware', 'Malware / fake download'],
  ['other', 'Other']
];
const LABEL = Object.fromEntries(CATEGORIES);
const EMPTY = { url: '', category: 'phishing', targetedBrand: '', description: '', proofUrl: '' };
const EMPTY_RECENT = { reports: [], stats: null };

// Always return a safe shape, whatever the backend sends back.
const normalizeRecent = (data) => ({
  reports: Array.isArray(data?.reports) ? data.reports : [],
  stats: data?.stats && typeof data.stats === 'object' ? data.stats : null
});

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString();
};

export default function ReportPage() {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState(null);
  const [recent, setRecent] = useState(EMPTY_RECENT);

  const loadRecent = () =>
    api('/reports/recent')
      .then((data) => setRecent(normalizeRecent(data)))
      .catch(() => setRecent(EMPTY_RECENT));

  useEffect(() => {
    loadRecent();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setMsg(null);
    try {
      const res = await api('/reports', { method: 'POST', body: form });
      setMsg({ ok: true, text: res?.message || 'Report submitted. Thank you!' });
      setForm(EMPTY);
      loadRecent();
    } catch (err) {
      setMsg({ ok: false, text: err?.message || 'Something went wrong. Please try again.' });
    } finally {
      setSending(false);
    }
  };

  const reports = recent?.reports ?? [];
  const stats = recent?.stats;

  return (
    <div className="grid gap-8 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <h1 className="text-3xl font-bold text-white">Report a scam website</h1>
        <p className="mt-2 text-slate-400">Your report helps protect others. Once our team verifies it, the site's risk score goes up for everyone who scans it.</p>

        <form onSubmit={submit} className="card mt-6 space-y-4 p-6">
          <div>
            <label className="label" htmlFor="url">Website address *</label>
            <input id="url" className="input" required value={form.url} onChange={set('url')} placeholder="https://suspicious-site.com" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="cat">Type of scam *</label>
              <select id="cat" className="input" value={form.category} onChange={set('category')}>
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="brand">Brand it pretends to be</label>
              <input id="brand" className="input" value={form.targetedBrand} onChange={set('targetedBrand')} placeholder="e.g. SBI, Amazon" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="desc">What happened?</label>
            <textarea id="desc" className="input min-h-28" maxLength={2000} value={form.description} onChange={set('description')}
              placeholder="e.g. Got an SMS saying my KYC expired, link asked for my debit card and OTP." />
            <p className="mt-1 text-xs text-slate-500">Add at least 20 characters or a proof link so the report can count.</p>
          </div>
          <div>
            <label className="label" htmlFor="proof">Proof link (screenshot, news article…)</label>
            <input id="proof" className="input" value={form.proofUrl} onChange={set('proofUrl')} placeholder="https://…" />
          </div>
          {msg && (
            <p className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border border-red-500/30 bg-red-500/10 text-red-300'}`}>{msg.text}</p>
          )}
          <button className="btn-primary w-full" disabled={sending}>{sending ? 'Submitting…' : 'Submit report'}</button>
          <p className="text-xs text-slate-500">Lost money? Don't wait for us — call <b>1930</b> and report at cybercrime.gov.in right away.</p>
        </form>
      </div>

      <aside className="lg:col-span-2">
        <div className="card p-6">
          <h2 className="font-semibold text-white">Recently verified scams</h2>
          {stats && (
            <p className="mt-1 text-sm text-slate-500">{stats.verified ?? 0} verified of {stats.total ?? 0} reports received</p>
          )}
          {reports.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No verified reports yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {reports.map((r, i) => (
                <li key={r?.id ?? i} className="py-3">
                  <p className="font-mono text-sm text-slate-200">{r?.domain}</p>
                  <p className="text-xs text-slate-500">
                    {LABEL[r?.category] || r?.category}
                    {r?.targetedBrand ? ` · pretends to be ${r.targetedBrand}` : ''}
                    {formatDate(r?.createdAt) ? ` · ${formatDate(r.createdAt)}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}