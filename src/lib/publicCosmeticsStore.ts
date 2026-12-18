// ─── Cache kosmetik publik per akun ───────────────────────────────────────────
// Dipakai chat/profil. Per uid (bukan per daftar uid), jadi pengirim baru di chat
// tidak membuat kosmetik pengirim lain hilang sementara. Disimpan di localStorage
// supaya saat web dibuka lagi kosmetik langsung tampil, lalu diperbarui di latar.

import { fetchPublicCosmetics, type PublicCosmetics } from "@/api/cosmetics";

type Entry = { value: PublicCosmetics; at: number };

const STORAGE_KEY = "aniwan.cosmeticsPublic.v1";
const FRESH_MS = 60_000; // sama dengan cache server
const KEEP_MS = 7 * 24 * 60 * 60_000; // data lama tetap ditampilkan sambil diperbarui
const MAX_ENTRIES = 500;
const BATCH = 50; // batas server per permintaan
const RETRY_MS = 15_000;

const entries = new Map<string, Entry>();
const inflight = new Set<string>();
const failedAt = new Map<string, number>();
const queue = new Set<string>();
const active = new Map<string, number>();
const listeners = new Set<() => void>();
let version = 0;
let loaded = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const now = Date.now();
    for (const [uid, entry] of Object.entries(JSON.parse(raw) as Record<string, Entry>)) {
      if (entry && typeof entry.at === "number" && now - entry.at < KEEP_MS && entry.value) entries.set(uid, entry);
    }
  } catch {
    // localStorage tidak tersedia / rusak: mulai kosong
  }
}

function persist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const newest = [...entries.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, MAX_ENTRIES);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(newest)));
    } catch {
      // penuh / mode privat: cukup di memori
    }
  }, 500);
}

function emit() {
  version++;
  listeners.forEach((l) => l());
}

async function flush() {
  flushTimer = null;
  const uids = [...queue];
  queue.clear();
  for (let i = 0; i < uids.length; i += BATCH) {
    const chunk = uids.slice(i, i + BATCH);
    chunk.forEach((u) => inflight.add(u));
    fetchPublicCosmetics(chunk)
      .then((data) => {
        const now = Date.now();
        for (const uid of chunk) {
          if (data[uid]) entries.set(uid, { value: data[uid], at: now });
          failedAt.delete(uid);
        }
        persist();
        emit();
      })
      .catch(() => {
        const now = Date.now();
        chunk.forEach((u) => failedAt.set(u, now));
      })
      .finally(() => chunk.forEach((u) => inflight.delete(u)));
  }
}

/** Minta data untuk uid yang belum ada / sudah lebih dari 60 detik (digabung jadi satu permintaan). */
export function requestPublicCosmetics(uids: string[]) {
  load();
  const now = Date.now();
  for (const uid of uids) {
    const entry = entries.get(uid);
    if (entry && now - entry.at < FRESH_MS) continue;
    if (inflight.has(uid) || now - (failedAt.get(uid) ?? 0) < RETRY_MS) continue;
    queue.add(uid);
  }
  if (queue.size && !flushTimer) flushTimer = setTimeout(flush, 16);
}

/** Tandai kedaluwarsa & muat ulang (mis. setelah memakai item). Tanpa argumen: semua uid yang sedang tampil. */
export function invalidatePublicCosmetics(uids?: string[]) {
  load();
  const targets = uids ?? [...active.keys()];
  for (const uid of targets) {
    const entry = entries.get(uid);
    if (entry) entries.set(uid, { ...entry, at: 0 });
    failedAt.delete(uid);
  }
  requestPublicCosmetics(targets.filter((u) => active.has(u)));
}

export function retainPublicCosmetics(uids: string[]) {
  uids.forEach((u) => active.set(u, (active.get(u) ?? 0) + 1));
}

export function releasePublicCosmetics(uids: string[]) {
  uids.forEach((u) => {
    const n = (active.get(u) ?? 1) - 1;
    if (n <= 0) active.delete(u);
    else active.set(u, n);
  });
}

export function getPublicCosmetics(uid: string): PublicCosmetics | undefined {
  load();
  return entries.get(uid)?.value;
}

export function subscribePublicCosmetics(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getPublicCosmeticsVersion = () => version;
