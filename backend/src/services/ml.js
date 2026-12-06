// Calls the Python ML service (ml/app.py).
const { mlApiUrl } = require('../config');

async function predictUrl(url) {
  try {
    const res = await fetch(`${mlApiUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(10000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { available: false, error: data.detail || `ML service returned ${res.status}` };
    return { available: true, ...data };
  } catch (e) {
    return { available: false, error: e.cause?.code === 'ECONNREFUSED' ? 'ML service is not running' : e.message };
  }
}

async function mlHealth() {
  try {
    const res = await fetch(`${mlApiUrl}/`, { signal: AbortSignal.timeout(3000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

module.exports = { predictUrl, mlHealth };
