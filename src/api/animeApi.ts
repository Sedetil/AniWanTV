// ─── Pintu masuk API ──────────────────────────────────────────────────────────
// Halaman tetap meng-import dari "@/api/animeApi"; implementasinya per domain:
//   client.ts   HTTP client, base URL, token login, ApiError
//   types.ts    tipe data anime (kontrak backend AniWan)
//   anime.ts    /api/v2/hianime/*
//   comics.ts   /api/v2/comics/*
//   donghua.ts  daftar donghua /animexin/* (detail & nonton lewat anime.ts, ID "donghua-")
//   account.ts  /api/v2/auth/*, /api/v2/tickets/*

export * from "./client";
export * from "./types";
export * from "./anime";
export * from "./comics";
export * from "./donghua";
export * from "./account";
