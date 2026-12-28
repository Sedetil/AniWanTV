import { getFirestore } from "firebase/firestore/lite";
import { firebaseApp } from "@/lib/firebase";

export const dbLite = firebaseApp ? getFirestore(firebaseApp) : null;
