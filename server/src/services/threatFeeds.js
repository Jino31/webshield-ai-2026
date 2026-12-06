// Google Safe Browsing + VirusTotal. Each feed is skipped (not failed) if its key is missing.
const { safeBrowsingKey, virusTotalKey } = require('../config');

async function checkSafeBrowsing(url) {
  if (!safeBrowsingKey) return { source: 'Google Safe Browsing', checked: false, flagged: false, error: 'API key not configured' };
  try {
    const res = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${safeBrowsingKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        client: { clientId: 'webshield-ai', clientVersion: '2.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url }]
        }
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const threats = [...new Set((data.matches || []).map((m) => m.threatType))];
    return { source: 'Google Safe Browsing', checked: true, flagged: threats.length > 0, threats };
  } catch (e) {
    return { source: 'Google Safe Browsing', checked: false, flagged: false, error: e.message };
  }
}

async function checkVirusTotal(url) {
  if (!virusTotalKey) return { source: 'VirusTotal', checked: false, flagged: false, error: 'API key not configured' };
  try {
    const id = Buffer.from(url).toString('base64url');
    const res = await fetch(`https://www.virustotal.com/api/v3/urls/${id}`, {
      headers: { 'x-apikey': virusTotalKey },
      signal: AbortSignal.timeout(7000)
    });
    if (res.status === 404) return { source: 'VirusTotal', checked: true, flagged: false, seen: false };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const stats = (await res.json()).data?.attributes?.last_analysis_stats || {};
    const malicious = stats.malicious || 0;
    const suspicious = stats.suspicious || 0;
    return {
      source: 'VirusTotal',
      checked: true,
      seen: true,
      // require 2+ engines — a single engine flag is often a false positive
      flagged: malicious >= 2,
      malicious,
      suspicious,
      totalEngines: Object.values(stats).reduce((a, b) => a + b, 0)
    };
  } catch (e) {
    return { source: 'VirusTotal', checked: false, flagged: false, error: e.message };
  }
}

async function checkThreatFeeds(url) {
  const results = await Promise.all([checkSafeBrowsing(url), checkVirusTotal(url)]);
  return {
    flagged: results.some((r) => r.flagged),
    anyChecked: results.some((r) => r.checked),
    results
  };
}

module.exports = { checkThreatFeeds };
