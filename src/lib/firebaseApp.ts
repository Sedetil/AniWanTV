import { initializeApp, type FirebaseApp } from "firebase/app";
import { firebaseConfig, isFirebaseConfigured } from "@/lib/firebase";

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
