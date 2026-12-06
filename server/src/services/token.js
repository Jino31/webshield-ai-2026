// Small HMAC-signed tokens (user sessions and admin sessions). No extra dependency.
const crypto = require('crypto');
const { authSecret } = require('../config');

const SECRET = authSecret || crypto.randomBytes(32).toString('hex');
if (!authSecret) console.log('[auth] AUTH_SECRET is not set: logins will reset whenever the server restarts. Set a long random AUTH_SECRET.');

const mac = (body) => crypto.createHmac('sha256', SECRET).update(body).digest('base64url');

function sign(payload, ttlMs = 30 * 24 * 3600 * 1000) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlMs })).toString('base64url');
  return `${body}.${mac(body)}`;
}

function verify(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const a = Buffer.from(sig || ''); const b = Buffer.from(mac(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}

module.exports = { sign, verify };
