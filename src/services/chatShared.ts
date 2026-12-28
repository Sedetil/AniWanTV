// Bagian chat yang tidak memerlukan Firestore, supaya halaman yang hanya menampilkan
// room atau waktu tidak ikut mengunduhnya.

import { safePhotoUrl } from "@/lib/safePhotoUrl";

export interface ChatRoom {
  id: string;
  name: string;
  icon: string;
  description: string;
  lastMessage: string | null;
  lastMessageBy: string | null;
  lastMessagePhoto: string | null;
  lastMessageAt: Date | null;
  unreadMentions: string[];
}

/** Room tempat spoiler boleh dibahas; isinya disamarkan di luar room itu. */
export const SPOILER_ROOM_ID = "spoiler-zone";

export const toDate = (v: unknown): Date | null => {
  const t = v as { toDate?: () => Date } | null | undefined;
  return t && typeof t.toDate === "function" ? t.toDate() : null;
};

export const toRoom = (id: string, d: Record<string, unknown>): ChatRoom => ({
  id,
  name: (d.name as string) || "Chat Room",
  icon: (d.icon as string) || "💬",
  description: (d.description as string) || "",
  lastMessage: (d.last_message as string) ?? null,
  lastMessageBy: (d.last_message_by as string) ?? null,
  lastMessagePhoto: safePhotoUrl(d.last_message_photo),
  lastMessageAt: toDate(d.last_message_at),
  unreadMentions: Array.isArray(d.unread_mentions) ? (d.unread_mentions as string[]) : [],
});

/** "baru saja", "5 mnt", "3 jam", "2 hr", lalu tanggal. */
export function timeAgo(date: Date | null): string {
  if (!date) return "";
  const s = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} mnt`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hr`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}
