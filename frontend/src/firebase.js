import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';

// Firebase web config. These values are public by design (they identify the project,
// they are not secrets). Env vars override them if you ever want to switch projects.
const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyD9lYekj1VogrIwXptTR8Lxp3Fn1RnUiI4',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'webshield--ai--2026.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'webshield--ai--2026',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'webshield--ai--2026.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '733553465588',
  appId: env.VITE_FIREBASE_APP_ID || '1:733553465588:web:4e1d864cc90cc90555a6a1',
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || 'G-H5TPYVPER7'
};

export const isFirebaseConfigured = !!(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
export const firebaseEnabled = isFirebaseConfigured;

const app = getApps()[0] || initializeApp(firebaseConfig);
const auth = getAuth(app);

// Analytics only works in supported browsers (it is blocked by some ad blockers), so never let it break the app.
isSupported().then((ok) => { if (ok) getAnalytics(app); }).catch(() => { /* ignore */ });

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

/** Opens the Google popup through Firebase. Returns the FIREBASE ID token, which the backend verifies. */
export async function googleSignIn() {
  const result = await signInWithPopup(auth, provider);
  const idToken = await result.user.getIdToken(); // must be the Firebase token (not Google's), the server checks it with firebase-admin
  if (!idToken) throw new Error('Sign-in did not return a token. Please try again.');
  return { user: result.user, idToken };
}

export const firebaseGoogleSignIn = async () => (await googleSignIn()).idToken;

export async function firebaseSignOut() {
  try { await signOut(auth); } catch { /* ignore */ }
}

export { app, auth };