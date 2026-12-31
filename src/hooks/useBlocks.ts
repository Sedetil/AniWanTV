// ─── Akun yang diblokir (React Query, per akun) ───────────────────────────────
// Kunci query memuat uid dan terdaftar di USER_SCOPED_QUERIES (AuthContext).

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchBlocks, setBlocked, type BlockedUser } from "@/api/moderation";
import { useAuth } from "@/contexts/AuthContext";

const NONE: BlockedUser[] = [];
const storageKey = (uid: string) => `aniwan.blocks.${uid}`;

const readSaved = (uid: string): BlockedUser[] | undefined => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(uid)) ?? "null");
    return Array.isArray(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
};

const save = (uid: string, list: BlockedUser[]) => {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(list));
  } catch {
    // Browser menolak penyimpanan: daftarnya tetap diambil dari server.
  }
};

export const useBlocks = () => {
  const { user } = useAuth();
  const uid = user?.uid ?? "";
  const query = useQuery({
    queryKey: ["blocks", uid],
    queryFn: async () => {
      const list = await fetchBlocks();
      save(uid, list);
      return list;
    },
    enabled: Boolean(uid),
    staleTime: 60_000,
    // Daftar terakhir dipakai dulu supaya tulisannya tidak sempat terlihat.
    initialData: () => readSaved(uid),
    initialDataUpdatedAt: 0,
  });
  const blocked = (uid && query.data) || NONE;
  return useMemo(() => {
    const uids = new Set(blocked.map((b) => b.uid));
    const names = new Set(blocked.map((b) => b.username));
    return {
      blocked,
      isBlocked: (id: string) => uids.has(id),
      /** Untuk kutipan dan pesan terakhir, yang hanya menyimpan nama. */
      isNameBlocked: (name: string | null) => name !== null && names.has(name),
    };
  }, [blocked]);
};

export const useSetBlocked = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? "";
  return useMutation({
    mutationFn: (target: BlockedUser & { blocked: boolean }) => setBlocked(target.uid, target.blocked),
    onSuccess: async (_, { blocked, uid: id, username }) => {
      await queryClient.cancelQueries({ queryKey: ["blocks", uid] });
      queryClient.setQueryData<BlockedUser[]>(["blocks", uid], (old = []) => {
        const rest = old.filter((b) => b.uid !== id);
        const next = blocked ? [...rest, { uid: id, username }] : rest;
        save(uid, next);
        return next;
      });
    },
  });
};
