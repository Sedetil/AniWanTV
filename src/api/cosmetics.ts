// ─── Kosmetik, level, dan tantangan (backend /api/v2/cosmetics) ───────────────

import { apiRequest, unwrapData } from "@/api/client";

export type CosmeticSlot = "name_color" | "frame" | "bubble" | "cover" | "title";
export type CosmeticRarity = "biasa" | "langka" | "epik" | "legendaris";
export type CosmeticEffect = "aurora" | "snow" | "sakura" | "stars";

export interface CosmeticStyle {
  colors?: string[];
  glow?: string;
  animated?: boolean;
  effect?: CosmeticEffect;
  text?: string;
  textColor?: string;
  imageUrl?: string;
  videoUrl?: string;
}

export interface PublicItem {
  id: string;
  slot: CosmeticSlot;
  name: string;
  rarity: CosmeticRarity;
  style: CosmeticStyle;
}

export type CosmeticUnlock =
  | { type: "level"; level: number }
  | { type: "shop"; price: number }
  | { type: "premium" }
  | { type: "challenge" };

export interface CatalogItem extends PublicItem {
  description: string;
  unlock: CosmeticUnlock;
  availableFrom: string | null;
  availableUntil: string | null;
  available: boolean;
}

export interface PublicCosmetics {
  level: number;
  equipped: Partial<Record<CosmeticSlot, PublicItem>>;
  /** Badge chat (admin/moderator/vip). Bisa dibaca tanpa login, beda dengan profil Firestore. */
  role?: "admin" | "moderator" | "vip" | null;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  description: string;
  kind: "watch" | "read" | "any";
  target: number;
  progress: number;
  claimed: boolean;
  seasonal: boolean;
  endsAt: string;
  reward: { xp: number; tickets?: number; item?: string };
}

export interface MyProgress {
  xp: number;
  level: number;
  levelXp: number;
  nextLevelXp: number;
  premium: boolean;
  xpMultiplier: number;
  xpPerEpisode: number;
  xpPerChapter: number;
  tickets: number;
  daily: { count: number; cap: number };
  owned: string[];
  equipped: Record<CosmeticSlot, string | null>;
  week: { id: string; endsAt: string; challenges: WeeklyChallenge[] };
}

export const SLOT_LABELS: Record<CosmeticSlot, string> = {
  name_color: "Warna Nama",
  frame: "Bingkai Avatar",
  bubble: "Bubble Chat",
  cover: "Sampul",
  title: "Gelar",
};

export const RARITY_LABELS: Record<CosmeticRarity, string> = {
  biasa: "Biasa",
  langka: "Langka",
  epik: "Epik",
  legendaris: "Legendaris",
};

export const fetchCosmeticsCatalog = async () =>
  unwrapData<CatalogItem[]>(await apiRequest("/api/v2/cosmetics/catalog"));

export const fetchPublicCosmetics = async (uids: string[]) =>
  unwrapData<Record<string, PublicCosmetics>>(
    await apiRequest(`/api/v2/cosmetics/public?uids=${encodeURIComponent(uids.join(","))}`)
  );

export const fetchMyProgress = async () =>
  unwrapData<MyProgress>(await apiRequest("/api/v2/cosmetics/me", { auth: "required" }));

export const buyCosmetic = async (itemId: string) =>
  unwrapData<{ itemId: string; tickets: number }>(
    await apiRequest("/api/v2/cosmetics/buy", { method: "POST", auth: "required", body: { itemId } })
  );

export const equipCosmetic = (slot: CosmeticSlot, itemId: string | null) =>
  apiRequest("/api/v2/cosmetics/equip", { method: "POST", auth: "required", body: { slot, itemId } });

export const claimChallenge = async (id: string) =>
  unwrapData<{ xp: number; tickets: number; item: string | null }>(
    await apiRequest(`/api/v2/cosmetics/challenges/${encodeURIComponent(id)}/claim`, { method: "POST", auth: "required" })
  );
