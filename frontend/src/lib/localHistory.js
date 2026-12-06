// Scan history kept in this browser, so the History page works even without a database.
const KEY = 'ws:history';
const MAX = 100;
export const getLocalHistory = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export function addLocalHistory(entry) {
  try {
    const list = [{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: new Date().toISOString(), ...entry }, ...getLocalHistory()].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch { /* storage full or blocked */ }
}
export const removeLocalHistory = (id) => { try { localStorage.setItem(KEY, JSON.stringify(getLocalHistory().filter((h) => h.id !== id))); } catch { /* ignore */ } };
export const clearLocalHistory = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };
