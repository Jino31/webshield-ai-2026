const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/** Small fetch wrapper: returns parsed JSON or throws an Error with the server's message. */
export async function api(path, { method = 'GET', body, token } = {}) {
  if (token === undefined) { try { token = localStorage.getItem('ws:token') || undefined; } catch { /* ignore */ } }
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Cannot reach the WebShield server. Check your internet connection or try again later.');
  }

  // Guard: if the server sent HTML (wrong API URL, SPA fallback, gateway error page),
  // fail loudly instead of silently treating it as an empty response.
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) {
    const err = new Error(`Server returned an unexpected response (${res.status}). Check the API URL, or wait a minute if the server is waking up.`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}