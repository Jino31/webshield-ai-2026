// Firebase Google sign-in. Active only when VITE_FIREBASE_* values are set.
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const firebaseEnabled = Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
const auth = firebaseEnabled ? getAuth(getApps()[0] || initializeApp(cfg)) : null;

// Opens the Google popup and returns a Firebase ID token for the backend to verify.
export async function firebaseGoogleSignIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const { user } = await signInWithPopup(auth, provider);
  return user.getIdToken();
}
export const firebaseSignOut = () => (auth ? fbSignOut(auth).catch(() => {}) : Promise.resolve());