/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL backend AniWan untuk build produksi. Default: https://ani-me.web.id */
  readonly VITE_API_BASE_URL?: string;
  /** Target proxy Vite saat `npm run dev`. Default: https://ani-me.web.id */
  readonly VITE_DEV_PROXY_TARGET?: string;

  // Firebase Web App (Firebase Console → Project settings → Your apps → Web)
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  /** Bucket Storage untuk foto profil/sampul. Default: aniwantv-mobile.firebasestorage.app */
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
