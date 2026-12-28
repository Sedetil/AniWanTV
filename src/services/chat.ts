// ─── Chat komunitas (sama dengan aplikasi: lib/services/chat_service.dart) ───
// Koleksi Firestore chat_rooms/{roomId}/messages. Field ditulis persis seperti
// aplikasi supaya pesan dari web dan HP saling terlihat.

import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/lib/firestore";
import { isPremiumActive } from "@/lib/premium";
import { safePhotoUrl } from "@/lib/safePhotoUrl";
import { toDate, toRoom, type ChatRoom } from "@/services/chatShared";

export { SPOILER_ROOM_ID, timeAgo, type ChatRoom } from "@/services/chatShared";

export interface ChatMention {
  userId: string;
  username: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  userId: string;
  username: string;
  photoUrl: string | null;
  isPremium: boolean;
  role: string;
  level: number;
  timestamp: Date | null;
  replyTo: { username: string; content: string } | null;
  mentions: ChatMention[];
  reactions: Record<string, string[]>;
}

export interface ChatUserProfile {
  username: string;
  photoUrl: string | null;
  isPremium: boolean;
  role: string;
}

/** Emoji reaksi yang sama dengan aplikasi (_reactionEmojis). */
export const REACTION_EMOJIS = ["❤️", "😂", "😮", "😢", "😡", "👍"];

export const MAX_MESSAGE_LENGTH = 1000;

const requireDb = () => {
  if (!db) throw new Error("Chat belum dikonfigurasi di web ini.");
  return db;
};

const toMessage = (id: string, d: Record<string, unknown>): ChatMessage => {
  // Pesan ditulis langsung oleh user lain: field yang salah tipe tidak boleh merusak halaman.
  const text = (v: unknown, fallback = "") => (typeof v === "string" && v ? v : fallback);
  const reply = d.replyTo && typeof d.replyTo === "object" ? (d.replyTo as Record<string, unknown>) : null;
  const reactions: Record<string, string[]> = {};
  Object.entries((d.reactions as Record<string, unknown>) || {}).forEach(([emoji, users]) => {
    const ids = Array.isArray(users) ? users.filter((u): u is string => typeof u === "string") : [];
    if (ids.length) reactions[emoji] = ids;
  });
  return {
    id,
    content: text(d.content),
    userId: text(d.userId),
    username: text(d.username, "User"),
    photoUrl: safePhotoUrl(d.photoUrl),
    isPremium: d.is_premium === true || d.is_premium === 1,
    role: text(d.role),
    level: Number(d.level) || 0,
    timestamp: toDate(d.timestamp),
    replyTo: reply ? { username: text(reply.username), content: text(reply.content) } : null,
    mentions: Array.isArray(d.mentions)
      ? (d.mentions as ChatMention[]).filter((m) => m && typeof m.username === "string" && m.username)
      : [],
    reactions,
  };
};

/** Semua room, urut dari yang paling lama dibuat (getChatRooms). */
export function subscribeRooms(onData: (rooms: ChatRoom[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(requireDb(), "chat_rooms"), orderBy("created_at", "asc"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => toRoom(d.id, d.data()))),
    (e) => onError?.(e)
  );
}

/** Room yang punya mention belum dibaca untuk user ini (badge di navbar). */
export function subscribeMentionRooms(uid: string, onData: (roomIds: string[]) => void) {
  const q = query(collection(requireDb(), "chat_rooms"), where("unread_mentions", "array-contains", uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.id)),
    () => onData([])
  );
}

/** 100 pesan terakhir sebuah room, realtime (getMessages). */
export function subscribeMessages(
  roomId: string,
  onData: (messages: ChatMessage[]) => void,
  onError?: (e: Error) => void,
  limit = 100
) {
  const q = query(
    collection(requireDb(), "chat_rooms", roomId, "messages"),
    orderBy("timestamp", "asc"),
    limitToLast(limit)
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => toMessage(d.id, d.data({ serverTimestamps: "estimate" })))),
    (e) => onError?.(e)
  );
}

/** Kirim pesan; profil pengirim diambil dari users/{uid} seperti aplikasi. */
export async function sendMessage({
  roomId,
  content,
  user,
  replyTo,
  mentions,
}: {
  roomId: string;
  content: string;
  user: User;
  replyTo?: { username: string; content: string } | null;
  mentions?: ChatMention[];
}) {
  const firestore = requireDb();
  const userSnap = await getDoc(doc(firestore, "users", user.uid)).catch(() => null);
  const u = userSnap?.exists() ? userSnap.data() : {};

  const username: string = u.username || user.displayName || "User";
  const photoUrl: string | null = u.photo_url || user.photoURL || null;

  const message: Record<string, unknown> = {
    content,
    userId: user.uid,
    username,
    photoUrl,
    is_premium: u.is_premium === true,
    role: u.role || "",
    level: Number(u.level) || 0,
    timestamp: serverTimestamp(),
  };
  if (replyTo) message.replyTo = { username: replyTo.username, content: replyTo.content };
  if (mentions?.length) message.mentions = mentions;

  await addDoc(collection(firestore, "chat_rooms", roomId, "messages"), message);

  const mentionedIds = (mentions || []).map((m) => m.userId).filter(Boolean);
  await updateDoc(doc(firestore, "chat_rooms", roomId), {
    last_message: content,
    last_message_by: username,
    last_message_photo: photoUrl,
    last_message_at: serverTimestamp(),
    last_message_mentions: mentionedIds,
    ...(mentionedIds.length ? { unread_mentions: arrayUnion(...mentionedIds) } : {}),
  });
}

/** Hapus badge mention saat user membuka room (clearMentionBadge). */
export async function clearMentionBadge(roomId: string, uid: string) {
  await updateDoc(doc(requireDb(), "chat_rooms", roomId), { unread_mentions: arrayRemove(uid) }).catch(() => {});
}

/** Satu reaksi per user; memilih emoji yang sama lagi = batal (toggleReaction). */
export async function toggleReaction(roomId: string, messageId: string, emoji: string, uid: string) {
  const firestore = requireDb();
  const ref = doc(firestore, "chat_rooms", roomId, "messages", messageId);
  await runTransaction(firestore, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const current = (snap.data().reactions as Record<string, string[]>) || {};
    const wasSelected = (current[emoji] || []).includes(uid);
    const next: Record<string, string[]> = {};
    Object.entries(current).forEach(([key, users]) => {
      const rest = (users || []).filter((id) => id !== uid);
      if (rest.length) next[key] = rest;
    });
    if (!wasSelected) next[emoji] = [...(next[emoji] || []), uid];
    tx.update(ref, { reactions: next });
  });
}

/** Hapus pesan sendiri (rules: hanya pemilik atau admin). */
export async function deleteMessage(roomId: string, messageId: string) {
  await deleteDoc(doc(requireDb(), "chat_rooms", roomId, "messages", messageId));
}

/** Profil terkini pengirim (nama/badge bisa berubah setelah pesan dikirim). */
const profileCache = new Map<string, Promise<ChatUserProfile | null>>();
export function fetchChatUserProfile(uid: string): Promise<ChatUserProfile | null> {
  if (!profileCache.has(uid)) {
    profileCache.set(
      uid,
      getDoc(doc(requireDb(), "users", uid))
        .then((snap) => {
          if (!snap.exists()) return null;
          const d = snap.data();
          return {
            // Kosong = belum ada di profil; pemanggil memakai nama yang tersimpan di pesan.
            username: typeof d.username === "string" ? d.username.trim() : "",
            photoUrl: safePhotoUrl(d.photo_url),
            isPremium: isPremiumActive(d),
            role: d.role || "",
          };
        })
        .catch(() => {
          profileCache.delete(uid);
          return null;
        })
    );
  }
  return profileCache.get(uid)!;
}
