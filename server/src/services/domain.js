// Domain-level checks: SSL certificate, domain age (RDAP), typosquatting.
const tls = require('tls');

// Official domains. Used to detect lookalikes (paypa1.com, amaz0n.in) AND to avoid
// flagging the real sites. Add brands relevant to your users.
const OFFICIAL_DOMAINS = [
  'paypal.com', 'paypal.me', 'google.com', 'google.co.in', 'youtube.com', 'gmail.com',
  'amazon.com', 'amazon.in', 'amazon.co.uk', 'flipkart.com', 'myntra.com',
  'facebook.com', 'instagram.com', 'whatsapp.com', 'linkedin.com', 'twitter.com', 'x.com',
  'microsoft.com', 'live.com', 'outlook.com', 'apple.com', 'icloud.com', 'netflix.com',
  'sbi.co.in', 'onlinesbi.sbi', 'hdfcbank.com', 'icicibank.com', 'axisbank.com', 'kotak.com',
  'paytm.com', 'phonepe.com', 'irctc.co.in', 'airtel.in', 'jio.com', 'binance.com', 'metamask.io'
];

function levenshtein(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = a[i - 1] === b[j - 1] ? diag : 1 + Math.min(diag, prev[j], prev[j - 1]);
      diag = tmp;
    }
  }
  return prev[b.length];
}

function checkTyposquat(domain) {
  if (OFFICIAL_DOMAINS.includes(domain)) return { isOfficial: true, suspicious: false, brand: domain, distance: 0 };
  let best = { brand: null, distance: Infinity };
  for (const brand of OFFICIAL_DOMAINS) {
    const d = levenshtein(domain, brand);
    if (d < best.distance) best = { brand, distance: d };
  }
  // 1–2 character edits away from a real brand domain = classic typosquat.
  // Short names are excluded (jio.com vs bio.com, x.com vs a.com are just different sites).
  const nameLen = best.brand.split('.')[0].length;
  const suspicious = (best.distance === 1 && nameLen >= 5) || (best.distance === 2 && nameLen >= 8);
  return { isOfficial: false, suspicious, ...best };
}

function checkSSL(host) {
  return new Promise((resolve) => {
    // rejectUnauthorized:false so we can inspect bad certificates and say WHY they're bad
    const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 6000 }, () => {
      const cert = socket.getPeerCertificate();
      const daysLeft = cert.valid_to ? Math.floor((new Date(cert.valid_to) - Date.now()) / 86400000) : null;
      resolve({
        available: true,
        valid: socket.authorized,
        error: socket.authorizationError ? String(socket.authorizationError) : null,
        issuer: cert.issuer?.O || cert.issuer?.CN || null,
        validTo: cert.valid_to || null,
        daysLeft
      });
      socket.end();
    });
    socket.on('error', (e) => resolve({ available: false, valid: false, error: e.code || e.message }));
    socket.on('timeout', () => { socket.destroy(); resolve({ available: false, valid: false, error: 'timeout' }); });
  });
}

// RDAP = modern JSON replacement for WHOIS. Free, no API key.
async function getDomainAge(domain) {
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(7000),
      headers: { Accept: 'application/rdap+json' }
    });
    if (!res.ok) return { available: false, error: `RDAP lookup failed (${res.status})` };
    const data = await res.json();
    const event = (name) => data.events?.find((e) => e.eventAction === name)?.eventDate || null;
    const registered = event('registration');
    const registrar = data.entities?.find((e) => e.roles?.includes('registrar'))
      ?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3] || null;
    return {
      available: Boolean(registered),
      registered,
      expires: event('expiration'),
      registrar,
      ageDays: registered ? Math.floor((Date.now() - new Date(registered)) / 86400000) : null,
      error: registered ? null : 'No registration date published'
    };
  } catch (e) {
    return { available: false, error: e.name === 'TimeoutError' ? 'Domain registry lookup timed out' : 'Domain registry lookup unavailable' };
  }
}

module.exports = { OFFICIAL_DOMAINS, levenshtein, checkTyposquat, checkSSL, getDomainAge };
