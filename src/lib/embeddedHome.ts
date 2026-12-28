import type { QueryClient } from "@tanstack/react-query";
import { toHomePage } from "@/api/anime";

declare global {
  interface Window {
    /** Data beranda yang sudah disisipkan ke halaman oleh api/home.ts. */
    __aniwanHomeData?: { at: number; json: unknown };
  }
}

/** Pakai data yang ikut di halaman; bila sudah lewat staleTime, diminta ulang di belakang layar. */
export function seedEmbeddedHome(client: QueryClient) {
  const embedded = window.__aniwanHomeData;
  delete window.__aniwanHomeData;
  if (!embedded) return;
  client.setQueryData(["animeHome"], toHomePage(embedded.json), { updatedAt: embedded.at });
}
