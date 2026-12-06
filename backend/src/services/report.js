// Turns a scan result into a readable report for the user (structured data + a printable HTML page).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yn = (v) => (v ? 'Yes' : 'No');
const list = (a) => (a && a.length ? a.join(', ') : 'None');

function buildSummary(scan) {
  const { page, ssl, domainAge: age } = scan.details;
  const parts = [];
  parts.push(`WebShield AI opened ${scan.url} and ran ${scan.checks.length} security checks. Result: ${scan.verdict} (${scan.score}/100).`);

  const st = page.siteType;
  if (st && st.primary.id !== 'unknown') parts.push(`Site type: ${st.primary.label} (${st.primary.confidence}% confidence)${st.risky ? ', a category with a higher risk of scams and malware' : ''}.`);
  if (!page.reachable) {
    parts.push(`The page could not be opened: ${page.error || 'no response'}. That alone does not prove it is safe or unsafe, so the score is based on the link itself, the domain and the threat databases.`);
  } else {
    const r = page.reading;
    const name = page.title ? `titled "${page.title.slice(0, 80)}"` : 'with no title';
    parts.push(`The page loaded (HTTP ${page.httpStatus}) in ${page.responseMs ?? '?'} ms and is ${name}${page.finalDomain !== scan.domain ? `, after redirecting to ${page.finalDomain}` : ''}.`);
    if (r) {
      if (r.description) parts.push(`It describes itself as: "${r.description.slice(0, 160)}".`);
      if (r.formCount) {
        parts.push(`It contains ${r.formCount} form(s)${r.sensitiveAsks.length ? ` and asks for: ${r.sensitiveAsks.join(', ')}` : ''}${page.externalFormTargets?.length ? `. Warning: a form sends data to another website (${page.externalFormTargets[0]})` : ''}.`);
      } else {
        parts.push('It has no forms, so it does not ask you to type anything.');
      }
    }
  }
  if (age?.available && age.ageDays !== null) parts.push(`The domain is ${age.ageDays < 365 ? `${age.ageDays} day(s)` : `${Math.floor(age.ageDays / 365)} year(s)`} old.`);
  if (ssl?.valid) parts.push(`Its SSL certificate is valid${ssl.issuer ? ` (issued by ${ssl.issuer})` : ''}.`);
  else if (ssl && ssl.available === false && !scan.details.urlSignals.isIpAddress) parts.push('No valid SSL certificate was found.');

  if (scan.factors.length) parts.push(`Main reasons for the score: ${scan.factors.slice(0, 3).map((f) => f.text).join('; ')}.`);
  else parts.push('No warning signs were found in any check.');
  parts.push({ high: 'Recommendation: do not use this website.', medium: 'Recommendation: be careful and do not enter personal details unless you are sure it is official.', low: scan.factors.length ? 'Recommendation: only minor warning signs were found, but still double-check the address before logging in.' : 'Recommendation: no warning signs were found, but still double-check the address before logging in.' }[scan.level]);
  return parts.join(' ');
}

function buildReport(scan) {
  const { page, ssl, domainAge: age, ml, threatFeeds: feeds, typosquat, urlSignals, verifiedReports } = scan.details;
  const r = page.reading;
  const S = { good: 'good', warn: 'warn', bad: 'bad', info: 'info' };
  const sections = [];

  sections.push({
    title: 'Overview',
    items: [
      { label: 'Link you scanned', value: scan.url },
      { label: 'Website (registered domain)', value: scan.domain },
      { label: 'Where the link really lands', value: scan.finalUrl, status: scan.finalUrl !== scan.url && page.crossDomainRedirect ? S.warn : S.info },
      { label: 'Verdict', value: `${scan.verdict} (${scan.score}/100)`, status: scan.level === 'high' ? S.bad : scan.level === 'medium' ? S.warn : S.good },
      { label: 'Scanned at', value: new Date(scan.scannedAt).toLocaleString('en-IN') },
      { label: 'Scan time', value: `${(scan.durationMs / 1000).toFixed(1)} seconds` }
    ]
  });

  sections.push({
    title: 'Connection and domain',
    items: [
      { label: 'Encrypted connection (HTTPS)', value: yn(urlSignals.isHttps), status: urlSignals.isHttps ? S.good : S.bad },
      { label: 'SSL certificate', value: ssl?.valid ? `Valid${ssl.issuer ? `, issued by ${ssl.issuer}` : ''}${ssl.daysLeft != null ? `, ${ssl.daysLeft} days left` : ''}` : (ssl?.error || 'Not checked / not valid'), status: ssl?.valid ? S.good : (urlSignals.isIpAddress ? S.info : S.bad) },
      { label: 'Domain age', value: age?.available && age.ageDays != null ? `${age.ageDays} days${age.registrar ? ` · registrar: ${age.registrar}` : ''}` : (age?.error || 'Unknown'), status: age?.available && age.ageDays != null ? (age.ageDays < 30 ? S.bad : age.ageDays < 180 ? S.warn : S.good) : S.info },
      { label: 'Hosting', value: urlSignals.hostingPlatform ? `Free hosting subdomain on ${urlSignals.hostingPlatform}` : 'Own domain', status: urlSignals.hostingPlatform ? S.warn : S.good },
      { label: 'Looks like a known brand?', value: typosquat.isOfficial ? `Official ${typosquat.brand} domain` : typosquat.suspicious ? `Possible lookalike of ${typosquat.brand}` : urlSignals.brandMention ? `Uses the name "${urlSignals.brandMention}" on a different domain` : 'No', status: typosquat.isOfficial ? S.good : (typosquat.suspicious || urlSignals.brandMention) ? S.bad : S.good },
      { label: 'Redirects followed', value: page.reachable ? `${Math.max(page.redirectChain.length - 1, 0)}${page.crossDomainRedirect ? ` (ends on ${page.finalDomain})` : ''}` : 'n/a', status: page.crossDomainRedirect ? S.warn : S.info }
    ]
  });

  const st = page.siteType;
  if (st) {
    sections.push({
      title: 'What kind of website is this?',
      items: [
        { label: 'Type of site', value: st.primary.id === 'unknown' ? st.primary.label : `${st.primary.label} (${st.primary.confidence}% confidence)`, status: st.risky ? S.bad : S.info },
        { label: 'Why we think so', value: st.matched?.length ? `Keywords found: ${st.matched.join(', ')}` : st.explanation },
        { label: 'Also looks like', value: st.secondary?.length ? st.secondary.map((x) => x.label).join(', ') : 'Nothing else' },
        { label: 'Risk of this kind of site', value: st.risky ? st.explanation : 'No extra risk from the type of site', status: st.risky ? S.bad : S.good },
        { label: 'Pop-up / redirect ad networks', value: st.adNetworks?.length ? st.adNetworks.join(', ') : 'None found', status: st.adNetworks?.length ? S.warn : S.good }
      ]
    });
  }
  if (!page.reachable || page.httpStatus >= 400) {
    sections.push({ title: 'Confidence', items: [{ label: 'Could the page be read?', value: page.reachable ? `The site answered with HTTP ${page.httpStatus} (it may block automated visitors), so its content could not be fully read` : `No: ${page.error || 'no response'}`, status: S.warn },
      { label: 'What this means', value: 'The verdict is based on the address, domain, certificate and threat databases only, so treat it as lower confidence.', status: S.warn }] });
  }
  if (page.reachable) {
    sections.push({
      title: 'What the page contains',
      items: [
        { label: 'Page title', value: page.title || 'None' },
        { label: 'Description', value: r?.description || 'None' },
        { label: 'Main headings', value: list(r?.headings) },
        { label: 'Text on the page', value: r ? `${r.wordCount} words${r.textSnippet ? ` — "${r.textSnippet.slice(0, 160)}…"` : ''}` : 'n/a' },
        { label: 'Forms', value: r ? `${r.formCount}${r.forms.length ? ' — ' + r.forms.map((f) => `${f.method} to ${f.sendsTo} (${list(f.fields)})`).join('; ') : ''}` : 'n/a', status: page.externalFormTargets?.length ? S.bad : S.info },
        { label: 'Asks you for', value: r?.sensitiveAsks?.length ? r.sensitiveAsks.join(', ') : 'Nothing sensitive found', status: r?.sensitiveAsks?.length ? S.warn : S.good },
        { label: 'Links', value: r ? `${r.linkCount} total, ${r.externalLinkCount} to other websites${r.externalDomains.length ? ` (top: ${r.externalDomains.slice(0, 4).map((d) => d.domain).join(', ')})` : ''}` : 'n/a' },
        { label: 'Scripts', value: r ? `${r.scriptCount} total${r.externalScriptDomains.length ? `; loaded from ${r.externalScriptDomains.map((d) => d.domain).join(', ')}` : ''}` : 'n/a', status: page.obfuscatedJs ? S.bad : S.info },
        { label: 'Hidden frames', value: String(page.hiddenIframes ?? 0), status: page.hiddenIframes ? S.warn : S.good },
        { label: 'Pressure wording', value: page.urgencyPhrases?.length ? page.urgencyPhrases.join(', ') : 'None found', status: page.urgencyPhrases?.length ? S.warn : S.good },
        { label: 'Contact details shown', value: r ? `Emails: ${list(r.contactEmails)} · Phones: ${list(r.contactPhones)} · Social: ${list(r.socialLinks)}` : 'n/a', status: r && !r.contactEmails.length && !r.contactPhones.length ? S.warn : S.info },
        { label: 'Security headers missing', value: list(page.missingSecurityHeaders), status: page.missingSecurityHeaders?.length > 2 ? S.warn : S.info },
        { label: 'Server', value: [page.server, page.poweredBy].filter(Boolean).join(' · ') || 'Not disclosed' }
      ]
    });
  } else {
    sections.push({ title: 'What the page contains', items: [{ label: 'Page could not be opened', value: page.error || 'No response', status: S.warn }] });
  }

  sections.push({
    title: 'Threat intelligence and AI',
    items: [
      { label: 'Google Safe Browsing / VirusTotal', value: feeds.flagged ? 'Listed as dangerous' : feeds.anyChecked ? 'Not listed' : 'Not checked (no API keys configured)', status: feeds.flagged ? S.bad : feeds.anyChecked ? S.good : S.info },
      { label: 'AI model', value: ml.available ? `${ml.phishing_probability}% likely to be phishing` : (ml.error || 'Unavailable'), status: ml.available ? (ml.phishing_probability >= 50 ? S.bad : S.good) : S.info },
      { label: 'Verified community reports', value: String(verifiedReports || 0), status: verifiedReports ? S.bad : S.good }
    ]
  });

  const findings = scan.factors.map((f) => ({ points: f.points, category: f.category, text: f.text }));
  const recommendations = [...scan.advice.tips];
  scan.advice.actions.forEach((a) => recommendations.push(`${a.label}: ${a.url}`));

  const profile = {
    siteType: page.siteType ? { label: page.siteType.primary.label, confidence: page.siteType.primary.confidence, risky: page.siteType.risky, keywords: page.siteType.matched || [], explanation: page.siteType.explanation } : null,
    title: page.title || '', description: r?.description || '', language: r?.language || '', readable: !!page.reachable && page.httpStatus < 400,
    asks: r?.sensitiveAsks || [],
    sendsDataTo: (r?.forms || []).map((f) => ({ to: f.sendsTo, otherSite: f.sendsToOtherSite, method: f.method, fields: f.fields })),
    domain: { name: scan.domain, ageDays: age?.available ? age.ageDays : null, registrar: age?.registrar || null, created: age?.created || null },
    hosting: { ip: scan.details.network?.ip || null, server: page.server || null, platform: urlSignals.hostingPlatform || null },
    ssl: { valid: !!ssl?.valid, issuer: ssl?.issuer || null, daysLeft: ssl?.daysLeft ?? null },
    technologies: r?.technologies || [], trackers: r?.trackers || [], adNetworks: page.adNetworks || [],
    contacts: { emails: r?.contactEmails || [], phones: r?.contactPhones || [], social: r?.socialLinks || [] },
    externalDomains: (r?.externalDomains || []).slice(0, 6), cookieCount: page.cookieCount ?? null,
    securityHeadersMissing: page.missingSecurityHeaders || [], stats: r ? { words: r.wordCount, links: r.linkCount, scripts: r.scriptCount, forms: r.formCount, images: r.imageCount } : null
  };
  return {
    profile,
    title: `WebShield AI scan report: ${scan.domain}`,
    generatedAt: new Date().toISOString(),
    verdict: scan.verdict, level: scan.level, score: scan.score,
    summary: buildSummary(scan), sections, findings, recommendations
  };
}

function renderReportHtml(report) {
  const color = { high: '#dc2626', medium: '#d97706', low: '#16a34a' }[report.level] || '#2563eb';
  const dot = { good: '#16a34a', warn: '#d97706', bad: '#dc2626', info: '#94a3b8' };
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(report.title)}</title>
<style>
body{font:15px/1.55 "Segoe UI",system-ui,Arial,sans-serif;color:#0f172a;margin:0;background:#f4f6fb}
.wrap{max-width:860px;margin:0 auto;padding:28px 20px 50px}
header{display:flex;gap:18px;align-items:center;margin-bottom:18px}
.badge{min-width:96px;height:96px;border-radius:50%;border:8px solid ${color};display:grid;place-content:center;text-align:center;background:#fff}
.badge b{font-size:30px;line-height:1;color:${color}}.badge small{color:#64748b}
h1{font-size:22px;margin:0 0 4px}.verdict{color:${color};font-weight:700;font-size:18px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:18px 20px;margin-bottom:16px}
h2{font-size:16px;margin:0 0 10px}
table{width:100%;border-collapse:collapse}td{padding:8px 6px;border-top:1px solid #eef2f7;vertical-align:top;font-size:14px}
tr:first-child td{border-top:0}td.l{width:34%;color:#475569}td.v{word-break:break-word}
.d{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px}
.f{display:flex;gap:10px;padding:6px 0}.p{min-width:44px;text-align:center;font-weight:700;color:${color};background:#f1f5f9;border-radius:6px;font-size:13px;height:fit-content;padding:2px 0}
footer{color:#64748b;font-size:12.5px;text-align:center;margin-top:20px}
@media print{.noprint{display:none}body{background:#fff}.card{break-inside:avoid;box-shadow:none}}
</style></head><body><div class="wrap">
<div class="noprint" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:8px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font:inherit">Print / Save as PDF</button></div>
<header><div class="badge"><div><b>${report.score}</b><small>/100</small></div></div>
<div><h1>${esc(report.title)}</h1><div class="verdict">${esc(report.verdict)}</div><div style="color:#64748b;font-size:13px">Generated ${esc(new Date(report.generatedAt).toLocaleString('en-IN'))}</div></div></header>
<div class="card"><h2>Summary</h2><p style="margin:0">${esc(report.summary)}</p></div>
${report.sections.map((s) => `<div class="card"><h2>${esc(s.title)}</h2><table>${s.items.map((i) =>
  `<tr><td class="l"><span class="d" style="background:${dot[i.status] || dot.info}"></span>${esc(i.label)}</td><td class="v">${esc(i.value)}</td></tr>`).join('')}</table></div>`).join('')}
<div class="card"><h2>Why this score</h2>${report.findings.length ? report.findings.map((f) => `<div class="f"><div class="p">+${f.points}</div><div>${esc(f.text)}<div style="color:#64748b;font-size:12.5px">${esc(f.category)}</div></div></div>`).join('') : '<p style="margin:0;color:#475569">No warning signs found.</p>'}</div>
<div class="card"><h2>What you should do</h2><ul style="margin:0;padding-left:20px">${report.recommendations.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
<footer>WebShield AI · automated analysis can be wrong, so double-check important decisions. Lost money? Call 1930 or visit cybercrime.gov.in.</footer>
</div></body></html>`;
}

module.exports = { buildReport, renderReportHtml };
