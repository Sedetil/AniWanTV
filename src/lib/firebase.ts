// ─── Firebase (Web App project aniwantv-mobile) ───────────────────────────────
// Konfigurasi dari env VITE_FIREBASE_*. Bila apiKey/appId belum diisi, login
// dinonaktifkan dan seluruh web tetap berjalan sebagai tamu.
//
// Firestore dipakai untuk data yang sama dengan aplikasi Android:
//   users/{uid}, watch_history, comic_reading_progress.
//
// Auth dan Firestore berukuran besar, jadi dipisah: firebaseAuth.ts, firestore.ts (realtime,
// tulis) dan firestoreLite.ts (sekali baca). Jangan diimpor langsung oleh kode beranda.

import { initializeApp, type FirebaseApp } from "firebase/app";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "aniwantv-mobile.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "aniwantv-mobile",
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.appId);

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured ? initializeApp(config) : null;
