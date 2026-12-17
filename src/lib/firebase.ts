// ─── Firebase (Web App project aniwantv-mobile) ───────────────────────────────
// Konfigurasi dari env VITE_FIREBASE_*. Bila apiKey/appId belum diisi, login
// dinonaktifkan dan seluruh web tetap berjalan sebagai tamu.
//
// Firestore dipakai untuk data yang sama dengan aplikasi Android:
//   users/{uid}, watch_history, comic_reading_progress.

import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "aniwantv-mobile.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "aniwantv-mobile",
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { auth, db };
