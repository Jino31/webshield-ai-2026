import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

// Profile edits (display name, bio, photo) are stored per account in this browser.
// They are layered on top of the account data, so signing in again never wipes them.
const KEY = 'ws:profileEdits';
const EVT = 'ws:profile-changed';

const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const idOf = (user) => String(user?.email || user?.id || 'guest').toLowerCase();

export const getEdits = (user) => readAll()[idOf(user)] || {};

export function saveEdits(user, edits) {
  const all = readAll();
  all[idOf(user)] = edits;
  try { localStorage.setItem(KEY, JSON.stringify(all)); }
  catch { throw new Error('Could not save your changes. Browser storage is full or blocked.'); }
  window.dispatchEvent(new Event(EVT));
}

export function resetEdits(user) {
  const all = readAll();
  delete all[idOf(user)];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(EVT));
}

/** Returns the signed-in user merged with their saved edits. Use this anywhere you show the name or avatar. */
export function useProfile() {
  const { user, ...auth } = useAuth();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const f = () => setTick((t) => t + 1);
    window.addEventListener(EVT, f);
    window.addEventListener('storage', f);
    return () => { window.removeEventListener(EVT, f); window.removeEventListener('storage', f); };
  }, []);

  return useMemo(() => {
    void tick;
    if (!user) return { ...auth, user: null, profile: null, edits: {} };
    const edits = getEdits(user);
    const profile = {
      ...user,
      name: edits.name || user.name || 'WebShield user',
      bio: edits.bio || '',
      // edits.picture: undefined = keep original, '' = removed, string = custom photo
      picture: edits.picture === undefined ? user.picture || '' : edits.picture
    };
    return { ...auth, user, profile, edits };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, tick]);
}