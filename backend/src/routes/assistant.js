// ShieldSense AI assistant. Reads any link in the user's message (scans it), answers from the
// FAQ knowledge base + the user's latest scan, and uses Google Gemini (if configured) for open questions.
const express = require('express');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { geminiApiKey, geminiModel } = require('../config');
const { scanUrl } = require('../services/scanner');
const { extractUrl, compactScan, describeScan, answerLocal, buildContext } = require('../services/agent');
const store = require('../store');

const router = express.Router();

let ai = null;
if (geminiApiKey) {
  try {
    const { GoogleGenAI } = require('@google/genai');
    ai = new GoogleGenAI({ apiKey: geminiApiKey });
  } catch (e) { console.log('[assistant] Gemini SDK unavailable:', e.message); }
}

// Optional knowledge base: backend/data/knowledge.json (any JSON — FAQs, scam types, tips)
let knowledge = '';
try {
  const file = path.join(__dirname, '..', '..', 'data', 'knowledge.json');
  if (fs.existsSync(file)) knowledge = JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8'))).slice(0, 20000);
} catch (e) {
  console.log('[assistant] could not load knowledge.json:', e.message);
}

const limiter = rateLimit({ windowMs: 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: 'Too many messages. Please wait a moment.' } });

const clip = (s, n) => String(s ?? '').slice(0, n);

router.get('/assistant/status', (req, res) => {
  res.json({ success: true, mode: ai ? 'ai' : 'knowledge-base', model: ai ? geminiModel : null });
});

router.post('/assistant', limiter, async (req, res) => {
  const { message, history = [], scan: clientScan } = req.body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ success: false, error: 'Message is required.' });
  }
  const text = clip(message.trim(), 2000);

  // 1) If the user pasted a link, scan it now so the answer is based on real data
  let scanned = null;
  const link = extractUrl(text);
  if (link) {
    try {
      scanned = await scanUrl(link, { countVerifiedReports: (d) => store.count('reports', { domain: d, verified: true }).catch(() => 0) });
    } catch (e) {
      if (e.status !== 400) console.log('[assistant] link scan failed:', e.message);
    }
  }
  const scan = scanned ? compactScan(scanned)
    : (clientScan && typeof clientScan === 'object' ? {
      url: clip(clientScan.url, 300), verdict: clip(clientScan.verdict, 30), score: Number(clientScan.score) || 0,
      factors: Array.isArray(clientScan.factors) ? clientScan.factors.slice(0, 10).map((f) => clip(f, 200)) : [],
      summary: clip(clientScan.summary, 1200), pageTitle: clip(clientScan.pageTitle, 150) } : null);

  const respond = (reply, source) => res.json({ success: true, reply, source, ...(scanned ? { scan: compactScan(scanned), report: scanned.report, reportHtml: scanned.reportHtml } : {}) });

  // 2) No AI key: answer from the built-in knowledge base (and scan result)
  if (!ai) return respond(scanned ? describeScan(compactScan(scanned)) : answerLocal(text, scan), 'knowledge-base');

  // 3) AI mode: Gemini with the FAQ + scan as grounding; fall back to the knowledge base on any error
  const contents = [
    ...history.slice(-8).filter((m) => m && typeof m.text === 'string').map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: clip(m.text, 2000) }] })),
    { role: 'user', parts: [{ text: scanned ? `${text}\n\n(The link in my message was just scanned; see the scan result.)` : text }] }
  ];
  try {
    const response = await ai.models.generateContent({
      model: geminiModel, contents,
      config: { systemInstruction: buildContext({ knowledge, message: text, scan }), temperature: 0.3, maxOutputTokens: 700 }
    });
    const reply = (response.text || '').trim();
    if (!reply) throw new Error('empty reply');
    return respond(reply, 'ai');
  } catch (e) {
    console.error('[assistant] Gemini error:', e.message);
    return respond(scanned ? describeScan(compactScan(scanned)) : answerLocal(text, scan), 'knowledge-base');
  }
});

module.exports = router;
