// The deep scan: runs every check in parallel and returns one report.
const { normalizeUrl, analyzeUrlSignals, assertPublicHost } = require('./url');
const { checkSSL, getDomainAge, checkTyposquat } = require('./domain');
const { analyzePage } = require('./page');
const { checkThreatFeeds } = require('./threatFeeds');
const { predictUrl } = require('./ml');
const { computeRisk } = require('./risk');
const { getAdvice } = require('./advice');
const dns = require('dns').promises;
const { buildReport, renderReportHtml } = require('./report');

/**
 * @param {string} rawUrl  anything the user typed
 * @param {{ countVerifiedReports?: (domain: string) => Promise<number> }} [opts]
 */
async function scanUrl(rawUrl, { countVerifiedReports } = {}) {
  const started = Date.now();
  const url = normalizeUrl(rawUrl);                // throws InvalidUrlError (400)
  const urlSignals = analyzeUrlSignals(url);
  const { host, domain } = urlSignals;

  // Block internal targets before ANY check connects to them.
  // A domain that doesn't exist is fine here — it's reported as a finding.
  try { await assertPublicHost(host); } catch (e) { if (e.status === 400) throw e; }

  const [ml, feeds, ssl, age, page, verifiedReports] = await Promise.all([
    predictUrl(url),
    checkThreatFeeds(url),
    urlSignals.isIpAddress ? Promise.resolve({ available: false, valid: false }) : checkSSL(host),
    // Sites on free hosting (x.vercel.app) have no registration date of their own —
    // looking up vercel.app's age would wrongly make every such site look old and trusted.
    urlSignals.hostingPlatform
      ? Promise.resolve({ available: false, notApplicable: true, error: `Free hosting subdomain on ${urlSignals.hostingPlatform} — no registration date` })
      : getDomainAge(domain),
    analyzePage(url),
    countVerifiedReports ? countVerifiedReports(domain).catch(() => 0) : Promise.resolve(0)
  ]);

  // If the link redirects to another site, check where it actually lands too.
  let combinedFeeds = feeds;
  if (page.crossDomainRedirect && page.finalUrl) {
    const final = await checkThreatFeeds(page.finalUrl);
    combinedFeeds = { ...feeds, flagged: feeds.flagged || final.flagged, finalUrlResults: final.results };
  }

  const typosquat = checkTyposquat(domain);
  const risk = computeRisk({ url, ml, feeds: combinedFeeds, ssl, age, typosquat, urlSignals, page, verifiedReports });

  const result = {
    url,
    domain,
    finalUrl: page.finalUrl || url,
    scannedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    ...risk,                                  // score, level, verdict, factors, checks
    advice: getAdvice(risk, domain),
    details: { ml, threatFeeds: combinedFeeds, ssl, domainAge: age, typosquat, urlSignals, page, verifiedReports }
  };
  // Server address (for the website profile)
  try { result.details.network = { ip: (await dns.lookup(new URL(result.finalUrl).hostname)).address }; } catch { result.details.network = { ip: null }; }
  // The written report the user receives: structured data + a printable HTML version
  result.report = buildReport(result);
  result.reportHtml = renderReportHtml(result.report);
  return result;
}

module.exports = { scanUrl };
