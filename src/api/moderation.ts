// ─── Lapor & blokir pengguna (sama dengan aplikasi: lib/services/moderation_service.dart) ───

import { apiRequest, unwrapData } from "./client";

/** Kuncinya sama dengan backend (moderation.service.ts). */
export const REPORT_REASONS = {
  spam: "Spam atau promosi",
  kasar: "Kata kasar atau menghina",
  spoiler: "Spoiler",
  seksual: "Konten seksual",
  lainnya: "Lainnya",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** `place`: kunci komentar, ID room, atau UID untuk profil. */
export interface ReportTarget {
  kind: "comment" | "chat" | "profile";
  place: string;
  itemId?: string;
}

export interface BlockedUser {
  uid: string;
  username: string;
}

export const sendReport = (target: ReportTarget, reason: ReportReason) =>
  apiRequest("/api/v2/reports", { method: "POST", auth: "required", body: { ...target, reason } });

export const fetchBlocks = async () =>
  unwrapData<BlockedUser[]>(await apiRequest("/api/v2/blocks", { auth: "required" }));

export const setBlocked = (uid: string, blocked: boolean) =>
  apiRequest(`/api/v2/blocks/${encodeURIComponent(uid)}`, { method: blocked ? "PUT" : "DELETE", auth: "required" });
