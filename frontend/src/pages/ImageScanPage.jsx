import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { LEVEL_STYLE } from '../components/RiskGauge.jsx';
import RiskGauge from '../components/RiskGauge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { addLocalHistory } from '../lib/localHistory.js';

const MAX_SIDE = 1600;

// Shrinks the picture (keeps uploads small) and returns the pixels so a QR code can be decoded.
async function prepare(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
  return { canvas: cv, dataUrl: cv.toDataURL('image/jpeg', 0.85), imageData: ctx.getImageData(0, 0, cv.width, cv.height) };
}

async function readQr(imageData) {
  try { const { default: jsQR } = await import('jsqr'); const c = jsQR(imageData.data, imageData.width, imageData.height); return c?.data ? [c.data] : []; } catch { return []; }
}

async function readText(canvas, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, { logger: (m) => m.status === 'recognizing text' && onProgress(Math.round(m.progress * 100)) });
  try { return (await worker.recognize(canvas)).data.text || ''; } finally { await worker.terminate(); }
}

const STEPS = ['Preparing the image…', 'Looking for QR codes…', 'Reading the text…', 'Checking for scam patterns…', 'Scanning links found…'];

export default function ImageScanPage() {
  const { guard, recordScan } = useAuth();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [pasted, setPasted] = useState('');
  const [step, setStep] = useState(-1);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [res, setRes] = useState(null);
  const [mode, setMode] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  const loading = step >= 0;

  useEffect(() => { api('/image-scan/status').then((d) => setMode(d.mode)).catch(() => {}); }, []);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pick = useCallback((f) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(f.type)) return setError('Please choose a PNG, JPG, WEBP or GIF image.');
    if (f.size > 10 * 1024 * 1024) return setError('Image is too large (max 10 MB).');
    setError(''); setRes(null); setNote(''); setFile(f); setPreview(URL.createObjectURL(f));
  }, []);

  useEffect(() => {
    const onPaste = (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) pick(f); };
    window.addEventListener('paste', onPaste); return () => window.removeEventListener('paste', onPaste);
  }, [pick]);

  const run = async () => {
    setError(''); setRes(null); setNote('');
    try {
      let body = { text: pasted };
      if (file) {
        setStep(0); const p = await prepare(file);
        setStep(1); const qrUrls = await readQr(p.imageData);
        let text = pasted;
        if (mode !== 'ai') {
          setStep(2); setPct(0);
          try { text = `${pasted}\n${await readText(p.canvas, setPct)}`; }
          catch { setNote('Text reading in the browser failed (it needs an internet connection the first time). Paste the text from the image below for a full check.'); }
        }
        body = { imageBase64: p.dataUrl.split(',')[1], mimeType: 'image/jpeg', text, qrUrls };
      }
      setStep(3);
      const t = setTimeout(() => setStep(4), 1200);
      const data = await api('/image-scan', { method: 'POST', body });
      clearTimeout(t);
      setRes(data); recordScan();
      addLocalHistory({ kind: 'image', url: file?.name || 'Pasted text', domain: `Image: ${data.imageType}`, level: data.level, verdict: data.verdict, score: data.score, reason: data.indicators?.[0]?.text || '' });
    } catch (e) { setError(e.message); } finally { setStep(-1); }
  };
  const submit = (e) => { e.preventDefault(); if (!file && !pasted.trim()) return setError('Upload an image or paste its text.'); guard(run); };

  const s = res ? LEVEL_STYLE[res.level] : null;
  const summary = res ? (res.level === 'high' ? 'This image shows several strong signs of a scam. Do not act on it.' : res.level === 'medium' ? 'This image has some warning signs. Treat it as unsafe until you verify it through an official channel.' : 'No clear scam signs were found in what could be read from this image. That is not a guarantee, so verify before paying or sharing details.') : '';
  const download = () => {
    const esc = (t) => String(t ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const html = `<!doctype html><meta charset="utf-8"><title>WebShield image scan report</title><body style="font-family:Arial;max-width:760px;margin:30px auto;line-height:1.5"><h1>WebShield AI: image scan report</h1><p>${esc(new Date(res.scannedAt).toLocaleString())} · File: ${esc(file?.name || 'pasted text')}</p><h2>${esc(res.verdict)} (risk ${res.score}/100)</h2><p>${esc(summary)}</p><p><b>Image type:</b> ${esc(res.imageType)}</p><h3>Checks</h3><ul>${res.checks.filter((c) => !c.info).map((c) => `<li>${c.found ? '❌' : '✅'} ${esc(c.name)}</li>`).join('')}</ul><h3>Reasons</h3><ul>${res.indicators.map((i) => `<li>${esc(i.text)}</li>`).join('') || '<li>None</li>'}</ul><h3>What to do</h3><ul>${res.advice.map((a) => `<li>${esc(a)}</li>`).join('')}</ul><h3>Text read</h3><pre style="white-space:pre-wrap">${esc(res.extractedText)}</pre><p><small>Guidance only. An image scan cannot prove a picture is unedited.</small></p>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'webshield-image-report.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const E = res?.entities;

  return (
    <div className="space-y-8">
      <section className="mx-auto max-w-3xl pt-4 text-center">
        <p className="mb-3 inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">Screenshots · SMS · WhatsApp · Payment proofs · QR codes · Posters</p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">Image scan</h1>
        <p className="mt-4 text-lg text-slate-400">Upload a picture and WebShield reads it, checks the links, numbers and wording, and tells you if someone may be trying to scam you.</p>
      </section>

      <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4">
        <div onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && input.current?.click()}
          className={`card relative cursor-pointer overflow-hidden border-2 border-dashed p-6 text-center transition ${drag ? 'border-emerald-400 bg-emerald-500/10' : 'border-line hover:border-emerald-500/50'}`}>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => pick(e.target.files[0])} />
          {preview ? (
            <div className="relative mx-auto inline-block"><img src={preview} alt="Selected" className="max-h-72 rounded-lg" />{loading && <div className="scan-line" />}</div>
          ) : (<><div className="text-4xl">🖼️</div><p className="mt-2 font-medium text-white">Drop an image here, click to choose, or paste with Ctrl+V</p><p className="text-sm text-slate-500">PNG, JPG, WEBP or GIF up to 10 MB</p></>)}
        </div>

        <details className="card p-4 text-left" open={!!note}>
          <summary className="cursor-pointer text-sm text-slate-300">Or paste the text from the image (optional)</summary>
          <textarea className="input mt-3 min-h-[100px]" placeholder="Paste the message text here" value={pasted} onChange={(e) => setPasted(e.target.value)} maxLength={6000} />
        </details>

        <button className="btn-primary w-full py-3" disabled={loading}>{loading ? 'Scanning…' : 'Scan image'}</button>
        {loading && (
          <div role="status" className="text-center">
            <p className="text-sm font-medium text-emerald-300">{STEPS[step]}{step === 2 && pct > 0 ? ` ${pct}%` : ''}</p>
            <div className="mx-auto mt-3 h-1.5 w-64 overflow-hidden rounded-full bg-white/10"><div className="img-bar h-full w-1/3 rounded-full bg-emerald-400" /></div>
          </div>
        )}
        {note && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{note}</p>}
        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
      </form>

      {res && (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className={`card flex flex-col items-center gap-6 p-6 sm:flex-row ${s.border}`}>
            <RiskGauge score={res.score} level={res.level} />
            <div className="flex-1 text-center sm:text-left">
              <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${s.bg} ${s.text}`}>{res.verdict}</span>
              <h2 className="mt-2 text-xl font-semibold text-white">{res.imageType}</h2>
              {res.description && <p className="mt-2 text-slate-300">{res.description}</p>}
              <p className="mt-3 font-medium text-slate-200">{summary}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start"><button onClick={download} className="btn-ghost py-2 text-sm">Download report</button><button onClick={() => window.print()} className="btn-ghost py-2 text-sm">Print / Save PDF</button></div>
              <p className="mt-2 text-xs text-slate-500">{res.mode === 'ai' ? 'Analysed by AI vision plus scam-pattern rules' : 'Text read in your browser, checked with scam-pattern rules'}</p>
            </div>
          </div>

          <section className="card p-5"><h3 className="font-semibold text-white">Checks performed</h3>
            <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {res.checks.filter((c) => !c.info || c.found).map((c) => (
                <li key={c.id} className="flex items-center gap-2 text-slate-300"><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] ${c.info ? 'bg-sky-500/15 text-sky-400' : c.found ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'}`}>{c.info ? 'i' : c.found ? '✕' : '✓'}</span>{c.name}</li>))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">{res.checks.filter((c) => !c.info && c.found).length} of {res.checks.filter((c) => !c.info).length} checks raised a warning.</p>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="card p-5"><h3 className="font-semibold text-white">Why this result</h3>
              {res.indicators.length ? <ul className="mt-3 space-y-2 text-sm text-slate-300">{res.indicators.map((i, k) => <li key={k} className="flex gap-2"><span className="text-red-400">⚠</span>{i.text}</li>)}</ul> : <p className="mt-3 text-sm text-slate-400">No scam patterns were found in the readable content.</p>}
              {res.genuineSignals.length > 0 && <ul className="mt-3 space-y-2 border-t border-line pt-3 text-sm text-slate-300">{res.genuineSignals.map((g, k) => <li key={k} className="flex gap-2"><span className="text-emerald-400">✓</span>{g}</li>)}</ul>}
              {res.aiReasoning && <p className="mt-3 border-t border-line pt-3 text-sm text-slate-400">{res.aiReasoning}</p>}
            </section>
            <section className="card p-5"><h3 className="font-semibold text-white">What it asks you to do</h3>
              {res.asksUserTo.length ? <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">{res.asksUserTo.map((a, k) => <li key={k}>{a}</li>)}</ul> : <p className="mt-3 text-sm text-slate-400">{res.indicators.length ? 'See the reasons on the left. The wording pushes you to act, pay or share details.' : 'Nothing risky was requested in the readable text.'}</p>}
              <h3 className="mt-5 font-semibold text-white">What to do now</h3>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">{res.advice.map((a, k) => <li key={k}>{a}</li>)}</ul>
            </section>
          </div>

          {(E.urls.length + E.phones.length + E.upis.length + E.emails.length + E.amounts.length > 0) && (
            <section className="card p-5"><h3 className="font-semibold text-white">Found in the image</h3>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                {[['Links', E.urls], ['Phone numbers', E.phones], ['UPI IDs', E.upis], ['Emails', E.emails], ['Amounts', E.amounts]].filter(([, v]) => v.length).map(([k, v]) => (
                  <div key={k}><dt className="text-slate-500">{k}</dt><dd className="break-all font-mono text-slate-200">{v.join(', ')}</dd></div>))}
              </dl></section>
          )}

          {res.linkScans.length > 0 && (
            <section className="card p-5"><h3 className="font-semibold text-white">Links scanned</h3>
              <ul className="mt-3 space-y-2">{res.linkScans.map((l, k) => { const st = LEVEL_STYLE[l.level] || LEVEL_STYLE.low; return (
                <li key={k} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="break-all font-mono text-slate-200">{l.domain || l.url}</span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.bg} ${st.text}`}>{l.verdict} · {l.score}</span></li>); })}</ul></section>
          )}

          {res.extractedText && <details className="card p-5"><summary className="cursor-pointer font-semibold text-white">Text read from the image</summary><pre className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{res.extractedText}</pre></details>}
          <p className="text-center text-xs text-slate-500">An image scan checks wording, links and patterns. It cannot prove a picture is unedited, and payment screenshots are easy to fake, so always confirm in your own bank app.</p>
        </div>
      )}
    </div>
  );
}
