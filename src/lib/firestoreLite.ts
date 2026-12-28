import { getFirestore } from "firebase/firestore/lite";
import { firebaseApp } from "@/lib/firebaseApp";

export const dbLite = firebaseApp ? getFirestore(firebaseApp) : null;
