// Public API: scan, history, scam reports, feedback.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { scanUrl } = require('../services/scanner');
const { normalizeUrl, registrableDomain } = require('../services/url');
const store = require('../store');
const { optionalUser } = require('../middleware/auth');

const router = express.Router();

const scanLimiter = rateLimit({ windowMs: 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: 'Too many scans. Please wait a minute and try again.' } });
const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: 'Too many submissions. Please try again later.' } });

const maskDomain = (d = '') => {
  const [name, ...rest] = d.split('.');
  if (!name || name.length <= 4) return d;
  return [`${name.slice(0, 3)}***${name.slice(-1)}`, ...rest].join('.');
};

// ---------- Scan ----------
router.post('/scan', scanLimiter, optionalUser, async (req, res, next) => {
  try {
    const report = await scanUrl(req.body?.url, {
      countVerifiedReports: (domain) => store.count('reports', { domain, verified: true }).catch(() => 0)
    });

    store.insert('scans', {
      url: report.url, domain: report.domain, score: report.score, level: report.level, verdict: report.verdict,
      siteType: report.details?.page?.siteType?.primary?.label || null,
      mlProbability: report.details?.ml?.available ? report.details.ml.phishing_probability : null,
      topFactors: report.factors.slice(0, 3).map((f) => f.text), userEmail: req.user?.email || null
    }).catch((e) => console.log('[scan] could not save log:', e.message));

    res.json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
});

// A signed-in user sees only their own scans.
router.get('/history', optionalUser, async (req, res) => {
  if (!req.user) return res.json({ success: true, history: [] });
  const history = await store.list('scans', { where: { userEmail: req.user.email }, limit: 50 });
  res.json({ success: true, history });
});

// ---------- Scam reports ----------
const CATEGORIES = ['phishing', 'fake_store', 'investment', 'job', 'malware', 'other'];

router.post('/reports', writeLimiter, optionalUser, async (req, res, next) => {
  try {
    const { url, category, description = '', proofUrl = '', targetedBrand = '' } = req.body || {};
    if (!CATEGORIES.includes(category)) return res.status(400).json({ success: false, error: 'Choose a valid category.' });

    const clean = normalizeUrl(url);
    const domain = registrableDomain(new URL(clean).hostname);
    const desc = String(description).trim().slice(0, 2000);
    const proof = String(proofUrl).trim().slice(0, 500) || null;

    // A report counts toward the risk score only after it has real detail
    // (20+ chars or a proof link) — admins can verify/unverify later.
    const issues = [];
    if (desc.length < 20 && !proof) issues.push('Add a description (20+ characters) or a proof link so this report can count.');
    if (proof && (await store.count('reports', { proofUrl: proof })) > 0) issues.push('This proof link was already used in another report.');

    const report = await store.insert('reports', {
      url: clean, domain, category, description: desc, proofUrl: proof,
      targetedBrand: String(targetedBrand).trim().slice(0, 100) || null,
      verified: false, severity: 'high'
    });

    res.status(201).json({
      success: true,
      reportId: report.id,
      domain,
      issues,
      message: issues.length
        ? 'Report saved. ' + issues.join(' ')
        : 'Thank you! Your report was saved and will be reviewed by our team.'
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/recent', async (req, res) => {
  const [reports, total, verified] = await Promise.all([
    store.list('reports', { where: { verified: true }, limit: 10 }), store.count('reports'), store.count('reports', { verified: true })
  ]);
  res.json({
    success: true,
    reports: reports.map((r) => ({ id: r.id, domain: maskDomain(r.domain), category: r.category, targetedBrand: r.targetedBrand, createdAt: r.createdAt })),
    stats: { total, verified }
  });
});

// ---------- Feedback ----------
const FB_TYPES = ['idea', 'bug', 'wrong_result', 'praise', 'other'];
router.post('/feedback', writeLimiter, optionalUser, async (req, res, next) => {
  try {
    const { name, email, message, type = 'other', rating } = req.body || {};
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ success: false, error: 'Name, email and message are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, error: 'Enter a valid email address.' });
    }
    const r = Number(rating);
    await store.insert('feedback', {
      name: name.trim().slice(0, 100), email: email.trim().toLowerCase().slice(0, 200), message: message.trim().slice(0, 2000),
      type: FB_TYPES.includes(type) ? type : 'other', rating: r >= 1 && r <= 5 ? Math.round(r) : null,
      userEmail: req.user?.email || null, reviewed: false
    });
    res.status(201).json({ success: true, message: 'Thanks for your feedback! Our team will read it.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
