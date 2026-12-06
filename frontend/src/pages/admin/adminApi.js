const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const KEY = 'ws:admin';
export const getAdminToken = () => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setAdminToken = (t) => { try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch { /* ignore */ } };

export async function adminApi(path, { method = 'GET', body, raw } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}/api/admin${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${getAdminToken()}`
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  // CSV / file downloads
  if (raw) {
    if (!res.ok) throw Object.assign(new Error('Download failed'), { status: res.status });
    return res.blob();
  }

  // Guard: if the server sent HTML (wrong API URL, SPA fallback, gateway error page),
  // fail loudly instead of silently treating it as an empty response.
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) {
    throw Object.assign(
      new Error(`Server returned an unexpected response (${res.status}). Check the API URL, or wait a minute if the server is waking up.`),
      { status: res.status }
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  }
  return data;
}