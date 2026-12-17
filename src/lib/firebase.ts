// ─── Firebase (Web App project aniwantv-mobile) ───────────────────────────────
// Konfigurasi dari env VITE_FIREBASE_*. Bila apiKey/appId belum diisi, login
// dinonaktifkan dan seluruh web tetap berjalan sebagai tamu.
//
// Firestore dipakai untuk data yang sama dengan aplikasi Android:
//   users/{uid}, watch_history, comic_reading_progress.
// Storage: foto profil & sampul (users/{uid}/profile_photo.jpg, cover_photo.jpg).

import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "aniwantv-mobile.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "aniwantv-mobile",
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  // Sama dengan aplikasi (firebase_options.dart): foto profil di users/{uid}/.
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "aniwantv-mobile.firebasestorage.app",
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { auth, db, storage };
