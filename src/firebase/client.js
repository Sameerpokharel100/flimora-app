import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut,
  onAuthStateChanged,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  setPersistence,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  ...(env.VITE_FIREBASE_APP_ID?.trim() ? { appId: env.VITE_FIREBASE_APP_ID.trim() } : {}),
};

export const missingFirebaseKeys = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID'].filter(
  (k) => !(env[k]?.trim())
);
export const missingWebAppId = !env.VITE_FIREBASE_APP_ID?.trim();
export const isFirebaseConfigured = missingFirebaseKeys.length === 0;
export const isNativePlatform = Capacitor.isNativePlatform();
export const firebaseProjectId = firebaseConfig.projectId || '';

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  // Persist sessions reliably on both mobile webview and desktop browsers.
  setPersistence(auth, isNativePlatform ? indexedDBLocalPersistence : browserLocalPersistence).catch(() => {});
}

export { app, auth, db };

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function subscribeToAuth(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  getRedirectResult(auth).catch(() => {});
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle() {
  if (!auth) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys to .env and rebuild.');
  }

  if (isNativePlatform) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result?.credential?.idToken;
    if (!idToken) {
      throw new Error('Google Sign-In did not return an ID token. Verify SHA-1 & google-services.json.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    return signInWithCredential(auth, credential);
  }

  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (err?.code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signInWithEmail(email, password) {
  if (!auth) throw new Error('Firebase is not configured yet.');
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(email, password, displayName = '') {
  if (!auth) throw new Error('Firebase is not configured yet.');
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
  }
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-fatal; user can resend verification from Auth banner or Settings.
  }
  return cred;
}

export async function resetPassword(email) {
  if (!auth) throw new Error('Firebase is not configured yet.');
  return sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerification(user) {
  if (!user) return;
  return sendEmailVerification(user);
}

export async function signOutUser() {
  if (isNativePlatform) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  if (auth) {
    await signOut(auth);
  }
}

export function friendlyAuthError(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-credential': 'Incorrect email or password. Please check your details and try again.',
    'auth/wrong-password': 'Incorrect password. Try again or reset your password.',
    'auth/user-not-found': 'No account found for this email address.',
    'auth/email-already-in-use': 'An account with this email already exists. Try signing in instead.',
    'auth/weak-password': 'Password must be at least 6 characters long.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/network-request-failed': 'Network error. Check your internet connection and retry.',
    'auth/popup-closed-by-user': 'Google sign-in window was closed before completing.',
    'auth/cancelled-popup-request': 'Sign-in cancelled.',
    'auth/unauthorized-domain': 'This domain is not authorized in Firebase Console → Authentication → Settings → Authorized domains.',
    'auth/operation-not-allowed': 'This sign-in provider is disabled in Firebase Console → Authentication → Sign-in method.',
  };
  return map[code] || err?.message || 'Authentication failed. Please try again.';
}
