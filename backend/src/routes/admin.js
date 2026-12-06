// Admin API: dashboard numbers, scans, feedback inbox, scam-report moderation, users, CSV export.
// Sign-in uses ADMIN_EMAIL + ADMIN_PASSWORD from the server environment.
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const store = require('../store');
const { sign } = require('../services/token');
const { adminAuth } = require('../middleware/auth');
const { mlHealth } = require('../services/ml');

const router = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { success: false, error: 'Too many attempts. Try again in a few minutes.' } });
const eq = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(); const y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };

router.get('/status', (req, res) => res.json({ success: true, configured: !!(config.adminEmail && config.adminPassword) }));

router.post('/login', loginLimiter, (req, res) => {
  if (!config.adminEmail || !config.adminPassword) return res.status(503).json({ success: false, error: 'Admin is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD on the server.' });
  const { email = '', password = '' } = req.body || {};
  const ok = eq(String(email).trim().toLowerCase(), config.adminEmail) && eq(password, config.adminPassword);
  if (!ok) return res.status(401).json({ success: false, error: 'Wrong email or password.' });
  res.json({ success: true, token: sign({ role: 'admin', email: config.adminEmail }, 12 * 3600 * 1000), email: config.adminEmail });
});

router.use(adminAuth);

const day = (iso) => String(iso).slice(0, 10);
const lastDays = (n) => Array.from({ length: n }, (_, i) => new Date(Date.now() - (n - 1 - i) * 86400000).toISOString().slice(0, 10));

router.get('/overview', async (req, res) => {
  const [scans, fbAll, reportsAll, users] = await Promise.all([
    store.list('scans', { limit: 5000 }), store.list('feedback', { limit: 5000 }), store.list('reports', { limit: 5000 }), store.list('users', { limit: 5000 })
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const lv = (l) => scans.filter((s) => s.level === l && s.verdict !== 'Not verified').length;
  const days = lastDays(14).map((d) => { const x = scans.filter((s) => day(s.createdAt) === d); return { date: d, total: x.length, high: x.filter((s) => s.level === 'high').length, medium: x.filter((s) => s.level === 'medium').length, low: x.filter((s) => s.level === 'low').length }; });

  const domains = {};
  scans.filter((s) => s.level !== 'low').forEach((s) => { domains[s.domain] = domains[s.domain] || { domain: s.domain, count: 0, maxScore: 0 }; domains[s.domain].count += 1; domains[s.domain].maxScore = Math.max(domains[s.domain].maxScore, s.score || 0); });
  const factors = {};
  scans.forEach((s) => (s.topFactors || []).forEach((f) => { factors[f] = (factors[f] || 0) + 1; }));
  const types = {};
  scans.forEach((s) => { if (s.siteType) types[s.siteType] = (types[s.siteType] || 0) + 1; });
  const ratings = fbAll.filter((f) => f.rating);
  const ml = await mlHealth();

  res.json({
    success: true,
    kpis: {
      totalScans: scans.length, scansToday: scans.filter((s) => day(s.createdAt) === today).length,
      dangerous: lv('high'), suspicious: lv('medium'), safe: lv('low'), notVerified: scans.filter((s) => s.verdict === 'Not verified').length,
      avgScore: scans.length ? Math.round(scans.reduce((a, s) => a + (s.score || 0), 0) / scans.length) : 0,
      users: users.length, newUsers7d: users.filter((u) => Date.now() - new Date(u.createdAt) < 7 * 86400000).length,
      feedback: fbAll.length, feedbackUnread: fbAll.filter((f) => !f.reviewed).length,
      avgRating: ratings.length ? Math.round((ratings.reduce((a, f) => a + f.rating, 0) / ratings.length) * 10) / 10 : null,
      reports: reportsAll.length, reportsPending: reportsAll.filter((r) => !r.verified).length
    },
    days,
    topDomains: Object.values(domains).sort((a, b) => b.count - a.count).slice(0, 6),
    topFactors: Object.entries(factors).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([text, count]) => ({ text, count })),
    siteTypes: Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, count]) => ({ label, count })),
    recentScans: scans.slice(0, 8), recentFeedback: fbAll.slice(0, 4),
    system: {
      storage: store.mode(), uptimeSec: Math.round(process.uptime()), node: process.version, serverTime: new Date().toISOString(),
      services: { ml: !!ml, safeBrowsing: !!config.safeBrowsingKey, virusTotal: !!config.virusTotalKey, gemini: !!config.geminiApiKey, googleLogin: !!config.googleClientId, mongodb: store.mode() === 'mongodb' }
    }
  });
});

const num = (v, d, max) => Math.min(Math.max(parseInt(v, 10) || d, 1), max);

router.get('/scans', async (req, res) => {
  const level = ['low', 'medium', 'high'].includes(req.query.level) ? req.query.level : null;
  const q = String(req.query.q || '').toLowerCase();
  let items = await store.list('scans', { where: level ? { level } : {}, limit: 2000 });
  if (q) items = items.filter((s) => `${s.url} ${s.domain}`.toLowerCase().includes(q));
  res.json({ success: true, total: items.length, items: items.slice(0, num(req.query.limit, 100, 500)) });
});

router.get('/feedback', async (req, res) => {
  let items = await store.list('feedback', { limit: 2000 });
  if (req.query.status === 'unread') items = items.filter((f) => !f.reviewed);
  if (req.query.status === 'read') items = items.filter((f) => f.reviewed);
  res.json({ success: true, total: items.length, items: items.slice(0, num(req.query.limit, 100, 500)) });
});
router.patch('/feedback/:id', async (req, res) => {
  const r = await store.update('feedback', req.params.id, { reviewed: !!req.body?.reviewed });
  r ? res.json({ success: true, item: r }) : res.status(404).json({ success: false, error: 'Not found' });
});
router.delete('/feedback/:id', async (req, res) => {
  (await store.remove('feedback', req.params.id)) ? res.json({ success: true }) : res.status(404).json({ success: false, error: 'Not found' });
});

router.get('/reports', async (req, res) => {
  let items = await store.list('reports', { limit: 2000 });
  if (req.query.status === 'pending') items = items.filter((r) => !r.verified);
  if (req.query.status === 'verified') items = items.filter((r) => r.verified);
  res.json({ success: true, total: items.length, items: items.slice(0, num(req.query.limit, 100, 500)) });
});
router.patch('/reports/:id', async (req, res) => {
  const r = await store.update('reports', req.params.id, { verified: !!req.body?.verified });
  r ? res.json({ success: true, item: r }) : res.status(404).json({ success: false, error: 'Not found' });
});
router.delete('/reports/:id', async (req, res) => {
  (await store.remove('reports', req.params.id)) ? res.json({ success: true }) : res.status(404).json({ success: false, error: 'Not found' });
});

router.get('/users', async (req, res) => {
  const [users, scans] = await Promise.all([store.list('users', { limit: 2000 }), store.list('scans', { limit: 5000 })]);
  const per = {};
  scans.forEach((s) => { if (s.userEmail) per[s.userEmail] = (per[s.userEmail] || 0) + 1; });
  res.json({ success: true, total: users.length, items: users.map((u) => ({ ...u, scans: per[u.email] || 0 })) });
});

// CSV download (sent with the admin token, so the frontend fetches it as a file)
const csv = (rows, cols) => [cols.join(','), ...rows.map((r) => cols.map((c) => `"${String(Array.isArray(r[c]) ? r[c].join(' | ') : r[c] ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`).join(','))].join('\n');
const EXPORTS = { scans: ['createdAt', 'url', 'domain', 'verdict', 'score', 'level', 'siteType', 'userEmail', 'topFactors'], feedback: ['createdAt', 'name', 'email', 'type', 'rating', 'message', 'reviewed'],
  reports: ['createdAt', 'url', 'domain', 'category', 'targetedBrand', 'description', 'proofUrl', 'verified'], users: ['createdAt', 'name', 'email', 'provider', 'logins', 'lastLogin'] };
router.get('/export/:type', async (req, res) => {
  const cols = EXPORTS[req.params.type];
  if (!cols) return res.status(404).json({ success: false, error: 'Unknown export' });
  const items = await store.list(req.params.type, { limit: 5000 });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="webshield-${req.params.type}.csv"`);
  res.send(csv(items, cols));
});

module.exports = router;
