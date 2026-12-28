import { getFirestore } from "firebase/firestore";
import { firebaseApp } from "@/lib/firebaseApp";

export const db = firebaseApp ? getFirestore(firebaseApp) : null;
