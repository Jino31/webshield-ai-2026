// Turns all scan signals into one explainable result:
//   score 0-100, level, a list of factors (why), and a checklist (what was checked).

function computeRisk({ url, ml, feeds, ssl, age, typosquat, urlSignals, page, verifiedReports = 0 }) {
  const factors = [];
  const add = (points, category, text) => factors.push({ points, category, text });

  // ---------- Threat intelligence ----------
  if (feeds.flagged) {
    const parts = feeds.results.filter((r) => r.flagged).map((r) =>
      r.source === 'VirusTotal' ? `VirusTotal (${r.malicious} engines)` : `${r.source} (${r.threats.join(', ')})`);
    add(60, 'Threat intelligence', `Listed as dangerous by ${parts.join(' and ')}`);
  }

  // ---------- ML model ----------
  const phishProb = ml.available ? ml.phishing_probability : null;
  if (phishProb !== null && phishProb >= 50) {
    add(Math.round(phishProb * 0.35), 'AI model', `AI model rates this URL ${phishProb}% likely to be phishing`);
  }

  // ---------- Domain ----------
  if (age.available && age.ageDays !== null) {
    if (age.ageDays < 30) add(25, 'Domain', `Domain was registered only ${age.ageDays} day(s) ago — most scam sites are brand new`);
    else if (age.ageDays < 180) add(10, 'Domain', `Domain is fairly new (${age.ageDays} days old)`);
  }
  if (typosquat.suspicious) {
    add(25, 'Impersonation', `Domain looks like "${typosquat.brand}" with ${typosquat.distance} character(s) changed — possible lookalike`);
  } else if (urlSignals.brandMention && !typosquat.isOfficial) {
    add(25, 'Impersonation', `Uses the name "${urlSignals.brandMention}" but the real domain is ${urlSignals.domain}`);
  }

  // ---------- Connection security ----------
  if (!urlSignals.isHttps) add(10, 'Security', 'Link uses http:// — anything you type is sent unencrypted');
  if (!page.dnsFailed && !urlSignals.isIpAddress) {
    if (!ssl.available) add(15, 'Security', 'No working SSL certificate');
    else if (!ssl.valid) add(15, 'Security', `SSL certificate is not trusted (${ssl.error})`);
  }

  // ---------- URL tricks ----------
  if (urlSignals.isIpAddress) add(15, 'URL', 'Uses a raw IP address instead of a domain name');
  if (urlSignals.hasAtSymbol) add(15, 'URL', 'Contains "@", a trick used to hide the real destination');
  if (urlSignals.punycode) add(20, 'URL', 'Uses lookalike international characters (punycode)');
  if (urlSignals.suspiciousTld) add(8, 'URL', `Domain ending ".${urlSignals.suspiciousTld}" is frequently used by scams`);
  if (urlSignals.shortener) add(5, 'URL', 'Link shortener hides the real destination');
  if (urlSignals.hostingPlatform) {
    add(10, 'Domain', `Hosted on ${urlSignals.hostingPlatform}, a free platform where anyone can publish a site in minutes (common for student projects, but also for phishing)`);
  }

  // ---------- Live page ----------
  if (page.dnsFailed) add(10, 'Page', 'Domain does not exist — the site may be fake, expired or already taken down');
  if (page.hasPasswordField && page.externalFormTargets?.length) {
    add(35, 'Page', `Login form sends your password to a different website (${page.externalFormTargets[0]})`);
  }
  if (page.brandInTitle) {
    if (page.hasPasswordField) add(30, 'Impersonation', `Page pretends to be "${page.brandInTitle}" and asks for a password`);
    else add(10, 'Impersonation', `Page title mentions "${page.brandInTitle}" but the site is ${page.finalDomain}`);
  }
  if (page.obfuscatedJs) add(15, 'Page', 'Contains hidden (obfuscated) JavaScript, common in phishing kits');
  if (page.urgencyPhrases?.length) add(8, 'Page', `Uses pressure tactics: "${page.urgencyPhrases.slice(0, 3).join('", "')}"`);
  if (page.crossDomainRedirect) add(10, 'Page', `Redirects you to a different website: ${page.finalDomain}`);
  const risky = (page.sensitiveAsks || []).filter((a) => a !== 'password');
  const untrusted = urlSignals.hostingPlatform || urlSignals.brandMention || typosquat.suspicious || page.brandInTitle
    || (age.available && age.ageDays !== null && age.ageDays < 180);
  if (page.reachable && risky.length && untrusted && !typosquat.isOfficial) {
    add(12, 'Page', `Page asks for sensitive details (${risky.join(', ')}) on a site that looks untrustworthy`);
  }
  if (page.siteType?.risky && !typosquat.isOfficial) {
    const st = page.siteType;
    add(st.points, 'Site type', `This looks like a "${st.primary.label}" website (${st.matched.join(', ')}). ${st.explanation}`);
  }
  if (page.adNetworks?.length) add(12, 'Page', `Loads aggressive pop-up / redirect ad networks (${page.adNetworks.slice(0, 3).join(', ')}), a common source of malware and scam pop-ups`);
  if (page.hiddenIframes > 0) add(5, 'Page', `${page.hiddenIframes} hidden frame(s) on the page`);

  // ---------- Community ----------
  if (verifiedReports > 0) add(Math.min(30, verifiedReports * 5), 'Community', `${verifiedReports} verified scam report(s) from users`);

  factors.sort((a, b) => b.points - a.points);
  const score = Math.min(100, factors.reduce((s, f) => s + f.points, 0));
  const level = score >= 70 ? 'high' : score >= 35 ? 'medium' : 'low';
  // If we could not read the page, never claim "Likely safe": we simply could not verify it.
  const unreadable = !page.reachable || page.httpStatus >= 400;
  const verdict = level === 'low' && unreadable ? 'Not verified' : { high: 'Dangerous', medium: 'Suspicious', low: 'Likely safe' }[level];

  return { score, level, verdict, factors, checks: buildChecks({ ml, feeds, ssl, age, typosquat, urlSignals, page, verifiedReports }) };
}

// Pass / warn / fail / unknown checklist shown in the UI
function buildChecks({ ml, feeds, ssl, age, typosquat, urlSignals, page, verifiedReports }) {
  const checks = [];
  const c = (name, status, detail) => checks.push({ name, status, detail });

  if (feeds.flagged) c('Threat databases', 'fail', 'Flagged by Google Safe Browsing / VirusTotal');
  else if (feeds.anyChecked) c('Threat databases', 'pass', `Not listed (${feeds.results.filter((r) => r.checked).map((r) => r.source).join(', ')})`);
  else c('Threat databases', 'unknown', 'No threat-feed API keys configured');

  if (!ml.available) c('AI model', 'unknown', ml.error);
  else if (ml.phishing_probability >= 50) c('AI model', 'fail', `${ml.phishing_probability}% phishing probability`);
  else c('AI model', 'pass', `${ml.phishing_probability}% phishing probability`);

  if (page.dnsFailed || urlSignals.isIpAddress) c('SSL certificate', 'unknown', page.dnsFailed ? 'Domain does not exist' : 'Not applicable for IP addresses');
  else if (ssl.valid) c('SSL certificate', 'pass', `Valid, issued by ${ssl.issuer || 'unknown'}${ssl.daysLeft !== null ? `, expires in ${ssl.daysLeft} days` : ''}`);
  else c('SSL certificate', 'fail', ssl.error || 'Invalid certificate');

  if (age.notApplicable) c('Domain age', 'warn', age.error);
  else if (!age.available) c('Domain age', 'unknown', age.error);
  else if (age.ageDays < 30) c('Domain age', 'fail', `${age.ageDays} days old`);
  else if (age.ageDays < 180) c('Domain age', 'warn', `${age.ageDays} days old`);
  else c('Domain age', 'pass', `${Math.floor(age.ageDays / 365)} year(s) old${age.registrar ? ` · ${age.registrar}` : ''}`);

  if (typosquat.isOfficial) c('Brand impersonation', 'pass', `Official domain (${typosquat.brand})`);
  else if (typosquat.suspicious || urlSignals.brandMention || page.brandInTitle) c('Brand impersonation', 'fail', 'Imitates a known brand');
  else c('Brand impersonation', 'pass', 'No lookalike brand detected');

  const urlTricks = [urlSignals.isIpAddress && 'IP address', urlSignals.hasAtSymbol && '"@" trick', urlSignals.punycode && 'punycode',
    urlSignals.suspiciousTld && `.${urlSignals.suspiciousTld} ending`, urlSignals.shortener && 'link shortener', !urlSignals.isHttps && 'no HTTPS'].filter(Boolean);
  c('URL structure', urlTricks.length ? 'warn' : 'pass', urlTricks.length ? urlTricks.join(', ') : 'No suspicious patterns');

  if (!page.reachable) c('Page content', 'unknown', page.error);
  else if ((page.hasPasswordField && page.externalFormTargets?.length) || page.obfuscatedJs) c('Page content', 'fail', 'Dangerous code or forms found');
  else if (page.urgencyPhrases?.length || page.hiddenIframes) c('Page content', 'warn', 'Some suspicious content');
  else c('Page content', 'pass', page.title ? `"${page.title.slice(0, 60)}"` : 'Nothing suspicious found');

  if (page.reachable) {
    const hops = page.redirectChain.length - 1;
    c('Redirects', page.crossDomainRedirect ? 'warn' : 'pass',
      page.crossDomainRedirect ? `Sends you to ${page.finalDomain}` : hops ? `${hops} redirect(s), same site` : 'No redirects');
  }

  c('Community reports', verifiedReports > 0 ? 'fail' : 'pass', verifiedReports > 0 ? `${verifiedReports} verified report(s)` : 'No verified reports');
  return checks;
}

module.exports = { computeRisk };
