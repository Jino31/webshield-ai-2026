// Opens the live page (safely) and looks for phishing patterns in it.
const { assertPublicHost, siteName, registrableDomain: getDomain, BRANDS } = require('./url');
const { classifySite, findAdNetworks } = require('./siteType');

const URGENCY = ['verify your account', 'account suspended', 'account has been suspended', 'confirm your identity',
  'unusual activity', 'update your payment', 'update your kyc', 'kyc update', 'kyc expired', 'login to continue',
  'your account will be', 'claim your prize', 'you have won', 'limited time offer', 'act now', 'within 24 hours'];
const SECURITY_HEADERS = ['strict-transport-security', 'content-security-policy', 'x-frame-options', 'x-content-type-options'];
const MAX_REDIRECTS = 5;
const MAX_HTML_CHARS = 1_000_000;

// Follows redirects manually so every hop is checked against private addresses.
async function fetchPage(startUrl) {
  const chain = [];
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const u = new URL(current);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error(`Redirects to unsupported protocol ${u.protocol}`);
    await assertPublicHost(u.hostname);

    const t0 = Date.now();
    const res = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) WebShieldAI-Scanner/2.0', Accept: 'text/html,*/*' }
    });
    chain.push({ url: current, status: res.status });

    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current).href;
      continue;
    }
    const headers = Object.fromEntries(res.headers.entries());
    const type = headers['content-type'] || '';
    const html = type.includes('html') || !type ? (await res.text()).slice(0, MAX_HTML_CHARS) : '';
    const cookieCount = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie().length : (headers['set-cookie'] ? 1 : 0);
    return { finalUrl: current, status: res.status, chain, headers, html, responseMs: Date.now() - t0, cookieCount, contentType: type };
  }
  throw new Error('Too many redirects');
}


// ---------- Reading the page like a person would ----------
const decode = (t = '') => t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const stripTags = (html) => decode(html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
};
const top = (arr, n) => {
  const count = {};
  arr.forEach((x) => { count[x] = (count[x] || 0) + 1; });
  return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, n).map(([domain, links]) => ({ domain, links }));
};

const SENSITIVE = [
  ['password', /type\s*=\s*["']?password/i],
  ['OTP / verification code', /\botp\b|one[- ]time (password|code)|verification code/i],
  ['card number', /card[ -]?number|credit card|debit card|cc-number|cardnumber/i],
  ['CVV', /\bcvv\b|\bcvc\b|security code/i],
  ['UPI PIN', /upi[ -]?pin|enter (your )?pin/i],
  ['Aadhaar number', /aadhaar|aadhar/i],
  ['PAN number', /\bpan (number|card)\b|\bpan\b\s*[:#]/i]
];
const SOCIAL = { 'facebook.com': 'Facebook', 'instagram.com': 'Instagram', 'twitter.com': 'X / Twitter', 'x.com': 'X / Twitter',
  'linkedin.com': 'LinkedIn', 'youtube.com': 'YouTube', 't.me': 'Telegram', 'wa.me': 'WhatsApp', 'whatsapp.com': 'WhatsApp' };

function readPage(html, finalUrl) {
  const base = new URL(finalUrl);
  const ownDomain = getDomain(base.hostname);
  const domOf = (href) => {
    try { const u = new URL(href, finalUrl); return ['http:', 'https:'].includes(u.protocol) ? getDomain(u.hostname) : null; } catch { return null; }
  };
  const tags = (re) => [...html.matchAll(re)].map((m) => m[0]);

  const metaTags = tags(/<meta\b[^>]*>/gi);
  const meta = (name) => {
    const t = metaTags.find((x) => new RegExp(`(name|property)\\s*=\\s*["']${name}["']`, 'i').test(x));
    return t ? decode(attr(t, 'content')).slice(0, 300) : '';
  };
  const headings = [...html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)].map((m) => stripTags(m[1])).filter(Boolean).slice(0, 6);
  const text = stripTags(html);

  const links = tags(/<a\b[^>]*>/gi).map((t) => attr(t, 'href')).filter((h) => h && !h.startsWith('#') && !/^(javascript|mailto|tel):/i.test(h));
  const linkDomains = links.map(domOf).filter(Boolean);
  const externalDomains = linkDomains.filter((d) => d !== ownDomain);

  const scripts = tags(/<script\b[^>]*>/gi);
  const scriptSrc = scripts.map((t) => attr(t, 'src')).filter(Boolean);
  const extScriptDomains = scriptSrc.map(domOf).filter((d) => d && d !== ownDomain);

  const formBlocks = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].map((m) => m[0]).slice(0, 10);
  const forms = formBlocks.map((b) => {
    const open = b.match(/<form\b[^>]*>/i)[0];
    const action = attr(open, 'action');
    const inputs = [...b.matchAll(/<input\b[^>]*>/gi)].map((m) => m[0]);
    return {
      method: (attr(open, 'method') || 'get').toUpperCase(),
      sendsTo: action ? (domOf(action) || 'this page') : 'this page',
      sendsToOtherSite: action ? (domOf(action) !== null && domOf(action) !== ownDomain) : false,
      fields: [...new Set(inputs.map((i) => (attr(i, 'type') || 'text').toLowerCase()).filter((t) => !['hidden', 'submit', 'button', 'image', 'reset'].includes(t)))]
    };
  });

  const inputsAll = tags(/<input\b[^>]*>/gi);
  const haystack = `${text} ${inputsAll.join(' ')}`;
  const sensitiveAsks = SENSITIVE.filter(([, re]) => re.test(haystack)).map(([label]) => label);

  const emails = [...new Set([...(html.match(/mailto:([^"'?\s>]+)/gi) || []).map((m) => m.slice(7)),
    ...(text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [])].map((e) => e.toLowerCase()))].slice(0, 3);
  const phones = [...new Set([...(html.match(/tel:([+\d\s-]{8,16})/gi) || []).map((m) => m.slice(4).trim()),
    ...(text.match(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g) || [])])].slice(0, 3);
  const social = [...new Set(linkDomains.map((d) => SOCIAL[d]).filter(Boolean))];

  const TECH = [['WordPress', /wp-content|wp-includes/i], ['Shopify', /cdn\.shopify\.com|myshopify/i], ['Wix', /wixstatic|wix\.com/i], ['Squarespace', /squarespace/i],
    ['React', /data-reactroot|react(\.|-)dom|__NEXT_DATA__/i], ['Next.js', /__NEXT_DATA__|_next\/static/i], ['Vue', /vue(\.|-)(runtime|global)|__vue/i], ['Angular', /ng-version|angular(\.|-)/i],
    ['Bootstrap', /bootstrap(\.min)?\.(css|js)/i], ['jQuery', /jquery(-|\.)/i], ['Cloudflare', /cdnjs\.cloudflare|cloudflare/i], ['Blogger', /blogspot|blogger\.com/i]];
  const TRACK = [['Google Analytics / Tag Manager', /googletagmanager|google-analytics|gtag\(/i], ['Facebook Pixel', /connect\.facebook\.net|fbq\(/i], ['Hotjar', /hotjar/i], ['Microsoft Clarity', /clarity\.ms/i], ['TikTok Pixel', /analytics\.tiktok/i], ['Google Ads', /googleadservices|doubleclick|pagead2/i]];
  return {
    technologies: TECH.filter(([, re]) => re.test(html)).map(([n]) => n),
    trackers: TRACK.filter(([, re]) => re.test(html)).map(([n]) => n),
    description: meta('description') || meta('og:description'),
    siteName: meta('og:site_name'),
    language: (html.match(/<html[^>]*\slang\s*=\s*["']?([a-zA-Z-]+)/i) || [])[1] || '',
    headings,
    textSnippet: text.slice(0, 320),
    wordCount: text ? text.split(' ').length : 0,
    forms, formCount: forms.length,
    sensitiveAsks,
    linkCount: links.length,
    externalLinkCount: externalDomains.length,
    externalDomains: top(externalDomains, 8),
    scriptCount: scripts.length,
    externalScriptDomains: top(extScriptDomains, 6),
    iframeCount: (html.match(/<iframe\b/gi) || []).length,
    imageCount: (html.match(/<img\b/gi) || []).length,
    hasFavicon: /<link[^>]+rel\s*=\s*["'][^"']*icon/i.test(html),
    contactEmails: emails, contactPhones: phones, socialLinks: social
  };
}

function analyzeHtml(html, finalUrl) {
  const lower = html.toLowerCase();
  const finalHost = new URL(finalUrl).hostname;
  const finalDomain = getDomain(finalHost);
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 200);

  const hasPasswordField = /<input[^>]+type\s*=\s*["']?password/i.test(html);
  const formActions = [...html.matchAll(/<form[^>]*\saction\s*=\s*["']([^"']*)["']/gi)].map((m) => m[1]);
  const externalFormTargets = [...new Set(formActions
    .map((a) => { try { return getDomain(new URL(a, finalUrl).hostname); } catch { return null; } })
    .filter((d) => d && d !== finalDomain))];

  const name = siteName(finalHost);
  const brandInTitle = BRANDS.find((b) => new RegExp(`\\b${b}\\b`, 'i').test(title) && name !== b) || null;
  const urgencyPhrases = URGENCY.filter((p) => lower.includes(p));
  const obfuscatedJs = /eval\s*\(\s*(atob|unescape|decodeURIComponent|String\.fromCharCode)\s*\(/i.test(html)
    || /document\.write\s*\(\s*unescape/i.test(html);
  const hiddenIframes = (html.match(/<iframe[^>]*(display\s*:\s*none|visibility\s*:\s*hidden|width\s*=\s*["']?0["'\s>]|height\s*=\s*["']?0["'\s>])/gi) || []).length;

  let reading = null;
  try { reading = readPage(html, finalUrl); } catch { /* reading is a bonus; never break the scan */ }
  const adNetworks = findAdNetworks(html);
  const siteType = classifySite({ host: finalHost, url: finalUrl, title, reading, adNetworkHits: adNetworks });
  return { title, hasPasswordField, externalFormTargets, brandInTitle, urgencyPhrases, obfuscatedJs, hiddenIframes,
    sensitiveAsks: reading?.sensitiveAsks || [], reading, adNetworks, siteType };
}

async function analyzePage(url) {
  const startDomain = getDomain(new URL(url).hostname);
  try {
    const page = await fetchPage(url);
    const finalDomain = getDomain(new URL(page.finalUrl).hostname);
    return {
      reachable: true,
      httpStatus: page.status,
      finalUrl: page.finalUrl,
      finalDomain,
      redirectChain: page.chain,
      crossDomainRedirect: finalDomain !== startDomain,
      missingSecurityHeaders: SECURITY_HEADERS.filter((h) => !page.headers[h]),
      server: page.headers.server || null,
      poweredBy: page.headers['x-powered-by'] || null,
      contentType: page.contentType || null,
      responseMs: page.responseMs,
      cookieCount: page.cookieCount,
      pageBytes: page.html ? page.html.length : 0,
      ...(page.html ? analyzeHtml(page.html, page.finalUrl) : {})
    };
  } catch (e) {
    const code = e.code || e.cause?.code;
    return {
      reachable: false,
      siteType: classifySite({ host: new URL(url).hostname, url }),
      dnsFailed: code === 'ENOTFOUND',
      blocked: e.status === 400,
      error: code === 'ENOTFOUND' ? 'Domain does not resolve (no DNS record)'
        : e.name === 'TimeoutError' ? 'Page took too long to respond' : (e.cause?.message || e.message)
    };
  }
}

module.exports = { analyzePage, analyzeHtml, fetchPage };
