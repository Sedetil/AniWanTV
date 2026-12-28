import { getAuth } from "firebase/auth";
import { firebaseApp } from "@/lib/firebaseApp";

export const auth = firebaseApp ? getAuth(firebaseApp) : null;
