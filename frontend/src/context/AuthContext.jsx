import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { api } from '../api.js';
import { isFirebaseConfigured, googleSignIn, firebaseSignOut } from '../firebase.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
const ASK_EVERY = 3; // a (skippable) sign-in request after every 3 scans
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
);

const GOOGLE_BTN = { background: '#fff', color: '#1f2937', border: '1px solid #dadce0' };
const GOOGLE_BTN_CLASS = 'mx-auto flex w-[280px] items-center justify-center gap-3 rounded-full py-2.5 text-sm font-medium shadow-sm transition hover:shadow disabled:opacity-60';

function LoginModal({ clientId, onGoogleError, onClose, onGoogle, onFirebase, onGuest, error, busy }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Sign in" className="card w-full max-w-sm p-7 text-center shadow-2xl">
        <img src="/shield.svg" alt="" className="mx-auto h-12 w-12" />
        <h2 className="mt-3 text-xl font-bold text-white">Sign in to WebShield</h2>
        <p className="mt-2 text-sm text-slate-400">Sign in with Google to keep your scan history safe. You can skip this and carry on scanning.</p>

        <div className="mt-5">
          {/* 1) Firebase Google sign-in (preferred when configured) */}
          {isFirebaseConfigured ? (
            <button type="button" onClick={onFirebase} disabled={busy} style={GOOGLE_BTN} className={GOOGLE_BTN_CLASS}>
              <GoogleLogo />{busy ? 'Signing in…' : 'Continue with Google'}
            </button>
          ) : clientId ? (
            /* 2) Old @react-oauth/google button (fallback) */
            <GoogleOAuthProvider clientId={clientId}>
              <div className="flex justify-center"><GoogleLogin onSuccess={(r) => r.credential && onGoogle(r.credential)} onError={() => onGoogleError()} shape="pill" size="large" text="continue_with" width="280" theme="outline" /></div>
            </GoogleOAuthProvider>
          ) : (
            /* 3) Nothing configured yet */
            <>
              <button type="button" onClick={() => setHint(true)} style={GOOGLE_BTN} className={GOOGLE_BTN_CLASS}><GoogleLogo />Continue with Google</button>
              {hint && <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-left text-xs text-amber-200">Google sign-in is not switched on yet. The site owner must set the <code>VITE_FIREBASE_*</code> variables (frontend) and <code>GOOGLE_CLIENT_ID</code> (backend). Use the quick sign-in below meanwhile.</p>}
            </>
          )}

          <p className="my-3 text-xs text-slate-500">or</p>
          <form onSubmit={(e) => { e.preventDefault(); onGuest(name, email); }} className="space-y-2 text-left">
            <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
            <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
            <button className="btn-primary w-full" disabled={busy}>Continue</button>
          </form>
        </div>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button onClick={onClose} className="mt-4 text-sm text-slate-500 hover:text-slate-300">Not now, continue scanning</button>
      </div>
    </div>
  );
}

const friendlyFirebaseError = (e) => {
  switch (e?.code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request': return 'Sign-in was cancelled.';
    case 'auth/popup-blocked': return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain': return 'This website address is not authorised in Firebase. Add it under Authentication → Settings → Authorized domains.';
    case 'auth/network-request-failed': return 'Network error. Check your connection and try again.';
    default: return e?.message || 'Google sign-in failed. Please try again.';
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => read('ws:user', null));
  const [count, setCount] = useState(() => Number(read('ws:scanCount', 0)) || 0);
  const [cfg, setCfg] = useState(null);
  const [modal, setModal] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);

  useEffect(() => { api('/auth/config').then(setCfg).catch(() => setCfg({ mode: 'demo' })); }, []);

  const finish = useCallback((res) => {
    try { if (!localStorage.getItem('ws:joined')) localStorage.setItem('ws:joined', new Date().toISOString()); } catch { /* ignore */ }
    setUser(res.user);
    try { localStorage.setItem('ws:user', JSON.stringify(res.user)); localStorage.setItem('ws:token', res.token); } catch { /* ignore */ }
    setModal(false); setError('');
    const run = pending.current; pending.current = null;
    run?.();
  }, []);

  // Google ID token -> your backend -> your own session token
  const onGoogle = useCallback(async (credential) => {
    setBusy(true); setError('');
    try { finish(await api('/auth/google', { method: 'POST', body: { credential } })); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }, [finish]);

  // Firebase popup -> Google ID token -> same backend route as before
  const onFirebase = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const { idToken } = await googleSignIn();
      finish(await api('/auth/google', { method: 'POST', body: { credential: idToken } }));
    } catch (e) {
      setError(friendlyFirebaseError(e));
    } finally { setBusy(false); }
  }, [finish]);

  const onGuest = async (name, email) => {
    setBusy(true); setError('');
    try { finish(await api('/auth/guest', { method: 'POST', body: { name, email } })); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const signOut = () => {
    setUser(null);
    firebaseSignOut();
    try { localStorage.removeItem('ws:user'); localStorage.removeItem('ws:token'); window.google?.accounts?.id?.disableAutoSelect(); } catch { /* ignore */ }
  };

  // Skipping the request never blocks the user: the scan they asked for still runs.
  const skip = useCallback(() => { const run = pending.current; pending.current = null; setModal(false); setError(''); run?.(); }, []);

  // guard(fn): runs fn now if allowed, otherwise asks the user to sign in first and runs fn afterwards.
  const guard = useCallback((fn) => {
    if (user || count === 0 || count % ASK_EVERY !== 0) return fn();
    pending.current = fn; setModal(true); return undefined;
  }, [user, count]);

  const recordScan = useCallback(() => {
    setCount((c) => { const n = c + 1; try { localStorage.setItem('ws:scanCount', String(n)); } catch { /* ignore */ } return n; });
  }, []);

  const value = useMemo(() => ({ user, signOut, guard, recordScan, scansLeft: Infinity, openLogin: () => setModal(true) }), [user, guard, recordScan, count]);

  return (
    <AuthCtx.Provider value={value}>
      {children}
      {modal && (
        <LoginModal
          clientId={cfg?.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID}
          onGoogleError={() => setError('Google sign-in was cancelled or blocked. Check that this site is an authorised origin.')}
          onClose={skip}
          onGoogle={onGoogle}
          onFirebase={onFirebase}
          onGuest={onGuest}
          error={error}
          busy={busy}
        />
      )}
    </AuthCtx.Provider>
  );
}