const { verify } = require('../services/token');

const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');

// Attaches req.user when a valid sign-in token is sent. Never blocks the request.
function optionalUser(req, res, next) {
  const p = verify(bearer(req));
  req.user = p && p.role !== 'admin' ? p : null;
  next();
}

function adminAuth(req, res, next) {
  const p = verify(bearer(req));
  if (!p || p.role !== 'admin') return res.status(401).json({ success: false, error: 'Admin sign-in required.' });
  req.admin = p;
  next();
}

module.exports = { optionalUser, adminAuth };
