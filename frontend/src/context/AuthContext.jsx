import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { api } from '../api.js';
import { firebaseEnabled, firebaseGoogleSignIn, firebaseSignOut } from '../firebase.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
const ASK_EVERY = 3; // a (skippable) sign-in request after every 3 scans
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

function LoginModal({ useFirebase, onFirebase, clientId, onGoogleError, onClose, onGoogle, onGuest, error, busy }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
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
          {useFirebase ? (
            <button type="button" onClick={onFirebase} disabled={busy} style={{ background: '#fff', color: '#1f2937', border: '1px solid #dadce0' }} className="mx-auto flex w-[280px] items-center justify-center gap-3 rounded-full py-2.5 text-sm font-medium shadow-sm transition hover:shadow disabled:opacity-60">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
              {busy ? 'Signing in…' : 'Continue with Google'}
            </button>
          ) : clientId ? (
            <GoogleOAuthProvider clientId={clientId}>
              <div className="flex justify-center"><GoogleLogin onSuccess={(r) => r.credential && onGoogle(r.credential)} onError={() => onGoogleError()} shape="pill" size="large" text="continue_with" width="280" theme="outline" /></div>
            </GoogleOAuthProvider>
          ) : (
            <>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-left text-xs leading-relaxed text-amber-200">
              <p className="font-semibold">Google sign-in is not switched on for this site yet.</p>
              <p className="mt-1 opacity-90">The owner needs to add the Firebase settings (<code>VITE_FIREBASE_*</code> on the website and <code>FIREBASE_PROJECT_ID</code> on the server). Until then, use quick sign-in below.</p>
            </div>
            <p className="my-3 text-xs text-slate-500">Quick sign-in (temporary)</p>
            <form onSubmit={(e) => { e.preventDefault(); onGuest(name, email); }} className="space-y-2 text-left">
              <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
              <input className="input" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
              <button className="btn-primary w-full" disabled={busy}>Continue</button>
            </form>
            </>
          )}
        </div>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <button onClick={onClose} className="mt-4 text-sm text-slate-500 hover:text-slate-300">Not now, continue scanning</button>
      </div>
    </div>
  );
}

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

  const onGoogle = useCallback(async (credential) => {
    setBusy(true); setError('');
    try { finish(await api('/auth/google', { method: 'POST', body: { credential } })); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }, [finish]);

  const onFirebase = useCallback(async () => {
    setBusy(true); setError('');
    try { finish(await api('/auth/firebase', { method: 'POST', body: { idToken: await firebaseGoogleSignIn() } })); }
    catch (e) { setError(e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request' ? 'Sign-in was cancelled.' : e.message || 'Google sign-in failed.'); }
    finally { setBusy(false); }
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
      {modal && <LoginModal useFirebase={firebaseEnabled} onFirebase={onFirebase} onGoogleError={() => setError('Google sign-in was cancelled or blocked. Check that this site is an authorised origin.')} clientId={cfg?.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID} onClose={skip} onGoogle={onGoogle} onGuest={onGuest} error={error} busy={busy} />}
    </AuthCtx.Provider>
  );
}