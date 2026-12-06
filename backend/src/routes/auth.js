// Sign-in: Google (verified server-side with google-auth-library) or a quick demo sign-in when Google is not configured.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { OAuth2Client } = require('google-auth-library');
const { googleClientId, firebaseProjectId } = require('../config');
const { sign } = require('../services/token');
const store = require('../store');

const router = express.Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { success: false, error: 'Too many attempts. Try again soon.' } });
let fbAuth = null;
if (firebaseProjectId) {
  const { initializeApp, getApps } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');
  const app = getApps()[0] || initializeApp({ projectId: firebaseProjectId }); // only the project id is needed to verify ID tokens
  fbAuth = getAuth(app);
}
const gClient = googleClientId ? new OAuth2Client(googleClientId) : null;

async function finish(res, user) {
  try {
    await store.upsert('users', { email: user.email }, (u) => ({ name: user.name, picture: user.picture, provider: user.provider, lastLogin: new Date().toISOString(), logins: (u?.logins || 0) + 1 }));
  } catch (e) { console.log('[auth] could not record user:', e.message); }
  res.json({ success: true, user, token: sign({ ...user, role: 'user' }) });
}

router.get('/auth/config', (req, res) => res.json({ success: true, googleClientId: googleClientId || null, mode: fbAuth ? 'firebase' : googleClientId ? 'google' : 'demo' }));

router.post('/auth/google', limiter, async (req, res) => {
  const { credential } = req.body || {};
  if (!googleClientId) return res.status(400).json({ success: false, error: 'Google sign-in is not configured on the server.' });
  if (typeof credential !== 'string' || credential.length < 100) return res.status(400).json({ success: false, error: 'Missing Google credential.' });
  try {
    const ticket = await gClient.verifyIdToken({ idToken: credential, audience: googleClientId });
    const info = ticket.getPayload();
    if (!info?.email || info.email_verified === false) return res.status(401).json({ success: false, error: 'Google sign-in could not be verified.' });
    await finish(res, { name: info.name || info.email, email: info.email.toLowerCase(), picture: info.picture || '', provider: 'google' });
  } catch {
    res.status(401).json({ success: false, error: 'Google sign-in could not be verified.' });
  }
});

router.post('/auth/firebase', limiter, async (req, res) => {
  if (!fbAuth) return res.status(400).json({ success: false, error: 'Firebase sign-in is not configured on the server.' });
  const { idToken } = req.body || {};
  if (typeof idToken !== 'string' || idToken.length < 100) return res.status(400).json({ success: false, error: 'Missing Firebase token.' });
  try {
    const info = await fbAuth.verifyIdToken(idToken);
    if (!info.email || info.email_verified === false) return res.status(401).json({ success: false, error: 'Google sign-in could not be verified.' });
    await finish(res, { name: info.name || info.email, email: info.email.toLowerCase(), picture: info.picture || '', provider: 'firebase' });
  } catch {
    res.status(401).json({ success: false, error: 'Google sign-in could not be verified.' });
  }
});

router.post('/auth/guest', limiter, async (req, res) => {
  if (googleClientId || fbAuth) return res.status(400).json({ success: false, error: 'Please sign in with Google.' });
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ success: false, error: 'Enter your name and a valid email.' });
  await finish(res, { name, email, picture: '', provider: 'demo' });
});

module.exports = router;