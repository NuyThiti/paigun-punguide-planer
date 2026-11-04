import { getApp, getApps, initializeApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { browserLocalPersistence, getAuth, setPersistence } from "firebase/auth";

// NEXT_PUBLIC_FIREBASE_* env vars (see .env.local) override each field, so a
// given environment can point at a different Firebase project without
// editing code. The punguide-d2923 values below are only the fallback for a
// missing or empty var: getAuth() throws auth/invalid-api-key at module load
// when apiKey is unset, which fails `next build` while it prerenders pages.
// None of these are secrets — a Firebase web config ships in the client
// bundle anyway; access is enforced by security rules and authorized domains.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyA_53RmdtJ8AWpgHsa2SQBcVa3hjBWCrjA",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "punguide-d2923.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "punguide-d2923",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "punguide-d2923.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "717073343631",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:717073343631:web:a2d2802d5e43d39bfabcfa",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-BD8G65QPKG",
};

// Reuse the existing app across Next.js hot reloads / repeated imports —
// initializeApp() throws if called twice for the same app.
export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);

// Default persistence (indexedDBLocalPersistence) opens an IndexedDB
// connection that Turbopack's dev-mode Fast Refresh can tear down mid-use —
// surfaces as a stray "Database is closing/hidden" console error right
// after sign-in, harmless but noisy. Switching to plain localStorage avoids
// that IndexedDB layer entirely.
if (typeof window !== "undefined") {
  setPersistence(auth, browserLocalPersistence).catch(() => {});

  // Firebase Auth still opens its own internal IndexedDB connections for
  // cross-tab session sync regardless of the persistence type set above —
  // the same Fast Refresh teardown can throw "Database is closing/hidden,
  // please refresh the page." from inside Firebase's own listeners, which
  // surfaces as an unhandled error/rejection that Next's dev error overlay
  // treats as a fatal crash even though it's a stale connection that
  // resolves itself on the next read. Swallow just this one known-benign
  // message (event.preventDefault() marks it "handled" so the overlay
  // doesn't fire) rather than hiding errors broadly.
  const isBenignIndexedDbTeardown = (message: unknown): boolean =>
    typeof message === "string" && message.toLowerCase().includes("database is closing");

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason as { message?: unknown } | string | undefined;
    const message = typeof reason === "string" ? reason : reason?.message;
    if (isBenignIndexedDbTeardown(message)) event.preventDefault();
  });
  window.addEventListener("error", (event) => {
    if (isBenignIndexedDbTeardown(event.message)) event.preventDefault();
  });
}

// Analytics needs `window` and isn't supported everywhere (e.g. Safari
// private browsing), so it's resolved lazily/async instead of at module
// load — this file is imported from both client and server code, and a
// top-level getAnalytics() call would throw during server rendering.
let analyticsPromise: Promise<Analytics | null> | null = null;
export function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!analyticsPromise) {
    analyticsPromise = isSupported().then((supported) => (supported ? getAnalytics(firebaseApp) : null));
  }
  return analyticsPromise;
}
