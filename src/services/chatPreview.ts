// Pratinjau chat di beranda. Memakai Firestore versi ringan (sekali ambil, tanpa koneksi
// yang terus terbuka).

import { collection, getDocs } from "firebase/firestore/lite";
import { dbLite } from "@/lib/firestoreLite";
import { toRoom, type ChatRoom } from "@/services/chatShared";

/** Room dengan aktivitas terbaru untuk pratinjau Beranda (getLatestMessages). */
export async function fetchLatestRooms(limit = 4): Promise<ChatRoom[]> {
  if (!dbLite) throw new Error("Chat belum dikonfigurasi di web ini.");
  const snap = await getDocs(collection(dbLite, "chat_rooms"));
  return snap.docs
    .map((d) => toRoom(d.id, d.data()))
    .sort((a, b) => (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0))
    .slice(0, limit);
}
