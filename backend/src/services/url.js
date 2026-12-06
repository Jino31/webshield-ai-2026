// URL parsing, URL-level red flags, and SSRF protection.
const dns = require('dns').promises;
const net = require('net');
const { getDomain, getDomainWithoutSuffix, getPublicSuffix } = require('tldts');

const SUSPICIOUS_TLDS = new Set(['tk', 'ml', 'ga', 'cf', 'gq', 'xyz', 'top', 'zip', 'mov', 'click', 'country',
  'work', 'loan', 'rest', 'cam', 'icu', 'buzz', 'monster', 'cyou', 'sbs', 'cfd']);
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'rb.gy', 'ow.ly',
  'shorturl.at', 'tiny.cc', 'v.gd']);

// Brand names scammers impersonate. A host containing one of these, whose registered
// name is NOT that brand, is a strong phishing signal (e.g. sbi-kyc-update.in).
const BRANDS = ['paypal', 'google', 'facebook', 'instagram', 'whatsapp', 'amazon', 'apple', 'microsoft',
  'netflix', 'flipkart', 'paytm', 'phonepe', 'sbi', 'onlinesbi', 'hdfc', 'hdfcbank', 'icici', 'icicibank',
  'axisbank', 'kotak', 'airtel', 'jio', 'irctc', 'linkedin', 'youtube', 'gpay', 'binance', 'metamask'];

class InvalidUrlError extends Error {
  constructor(message) { super(message); this.status = 400; }
}

function normalizeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s || s.length > 2048) throw new InvalidUrlError('Enter a valid URL, e.g. https://example.com');
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
  let u;
  try { u = new URL(withScheme); } catch { throw new InvalidUrlError('Enter a valid URL, e.g. https://example.com'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new InvalidUrlError('Only http:// and https:// links can be scanned');
  if (!u.hostname || (!u.hostname.includes('.') && !net.isIP(u.hostname))) {
    throw new InvalidUrlError('Enter a full domain name, e.g. example.com');
  }
  return u.href;
}

// allowPrivateDomains: treat free-hosting platforms (vercel.app, netlify.app, github.io,
// pages.dev, web.app, blogspot.com...) as suffixes, so "scam.vercel.app" is its own site
// and doesn't inherit vercel.app's age and reputation.
const PRIVATE = { allowPrivateDomains: true };

// "login.paypal.com.evil.xyz" -> "evil.xyz";  "mentorx-ai-hub.vercel.app" -> "mentorx-ai-hub.vercel.app"
function registrableDomain(host) {
  return getDomain(host, PRIVATE) || host;
}

// The domain actually bought from a registrar ("vercel.app" for any *.vercel.app site)
function icannDomain(host) {
  return getDomain(host) || host;
}

// "vercel.app" if the site is hosted on a free platform, otherwise null
function hostingPlatform(host) {
  const privateSuffix = getPublicSuffix(host, PRIVATE);
  return privateSuffix && privateSuffix !== getPublicSuffix(host) ? privateSuffix : null;
}

function siteName(host) {
  return (getDomainWithoutSuffix(host, PRIVATE) || '').toLowerCase();
}

function analyzeUrlSignals(url) {
  const u = new URL(url);
  const host = u.hostname.toLowerCase();
  const name = siteName(host);
  const tld = getPublicSuffix(host) || '';

  // undo digit-for-letter swaps before looking for brand names (paypa1 -> paypal)
  const unswapped = host.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's');
  // Long brand names match anywhere (paypalsecure.com); short ones only as a whole word
  // (sbi-kyc.in yes, lesbian.com no; apple-id.com yes, pineapple.com no).
  const tokens = new Set(unswapped.split(/[.\-_]/));
  const brandMention = BRANDS.find((b) => name !== b && (b.length >= 6 ? unswapped.includes(b) : tokens.has(b))) || null;

  return {
    host,
    domain: registrableDomain(host),
    registeredDomain: icannDomain(host),
    hostingPlatform: hostingPlatform(host),
    isHttps: u.protocol === 'https:',
    isIpAddress: net.isIP(host.replace(/^\[|\]$/g, '')) !== 0,
    hasAtSymbol: u.href.includes('@'),
    punycode: host.split('.').some((p) => p.startsWith('xn--')),
    suspiciousTld: SUSPICIOUS_TLDS.has(tld) ? tld : null,
    shortener: SHORTENERS.has(host),
    brandMention,
    subdomainCount: Math.max(host.split('.').length - registrableDomain(host).split('.').length, 0),
    length: u.href.length
  };
}

// ---------- SSRF protection: never let users make our server fetch internal addresses ----------
function isPrivateIp(ip) {
  const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (net.isIPv4(v4)) {
    return /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(v4);
  }
  return ip === '::1' || ip === '::' || /^f[cd]/i.test(ip) || /^fe80/i.test(ip);
}

async function assertPublicHost(hostname) {
  const clean = hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(clean) ? [{ address: clean }] : await dns.lookup(clean, { all: true });
  if (addrs.some((a) => isPrivateIp(a.address))) {
    throw new InvalidUrlError('This address points to a private or internal network and cannot be scanned');
  }
  return addrs.map((a) => a.address);
}

module.exports = {
  BRANDS, InvalidUrlError, normalizeUrl, registrableDomain, icannDomain, hostingPlatform, siteName,
  analyzeUrlSignals, isPrivateIp, assertPublicHost
};
