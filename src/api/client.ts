// ─── HTTP client bersama ──────────────────────────────────────────────────────
// Semua request ke backend AniWan (api-aniwatch-aniwan) lewat sini.

import { toast } from "sonner";

const trimSlash = (url: string) => url.replace(/\/+$/, "");

/**
 * Base URL backend AniWan.
 * - Dev: SELALU kosong → request relatif lewat proxy Vite (target diatur oleh
 *   VITE_DEV_PROXY_TARGET di vite.config.ts), supaya tidak terkena CORS.
 * - Produksi: VITE_API_BASE_URL, default https://ani-me.web.id.
 */
export const API_BASE_URL = trimSlash(
  import.meta.env.DEV ? "" : import.meta.env.VITE_API_BASE_URL || "https://ani-me.web.id"
);

/**
 * API lama (Railway) — hanya dipakai untuk Donghua, yang belum ada di backend AniWan.
 * Dev: kosong → lewat proxy Vite (/animexin). Produksi: VITE_LEGACY_API_BASE_URL.
 */
export const LEGACY_API_BASE_URL = trimSlash(
  import.meta.env.DEV
    ? ""
    : import.meta.env.VITE_LEGACY_API_BASE_URL || "https://web-production-273d.up.railway.app"
);

// ─── Token login (Firebase ID token) ─────────────────────────────────────────
// Diisi oleh AuthProvider; client tidak bergantung langsung pada Firebase.

type TokenProvider = () => Promise<string | null>;
let tokenProvider: TokenProvider = async () => null;

export const setAuthTokenProvider = (provider: TokenProvider) => {
  tokenProvider = provider;
};

// ─── Error ───────────────────────────────────────────────────────────────────

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: unknown = null
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Backend menandai episode terkunci dengan `isLocked: true` (401/403). */
  get isLocked(): boolean {
    return Boolean(
      this.body && typeof this.body === "object" && (this.body as { isLocked?: boolean }).isLocked
    );
  }
}

// ─── Request ─────────────────────────────────────────────────────────────────

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  /** "required": wajib login; "optional": kirim token bila ada; false: tanpa token. */
  auth?: "required" | "optional" | false;
  /** Base URL lain (mis. LEGACY_API_BASE_URL). */
  baseUrl?: string;
  signal?: AbortSignal;
  /** Tetap terkirim walau halaman sedang ditutup (mis. status offline). */
  keepalive?: boolean;
}

/** Request JSON. Melempar ApiError untuk status non-2xx atau body non-JSON. */
export async function apiRequest<T = unknown>(
  path: string,
  { method = "GET", body, auth = false, baseUrl = API_BASE_URL, signal, keepalive }: RequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = await tokenProvider();
    if (token) headers.Authorization = `Bearer ${token}`;
    else if (auth === "required") throw new ApiError("Silakan login terlebih dahulu.", 401);
  }

  // Cache di depan backend menyimpan respons GET berdasarkan URL saja (tanpa melihat
  // header Authorization), sehingga jawaban "tamu" bisa diberikan ke user yang login.
  // Respons per akun selalu diminta dengan URL unik.
  let url = `${baseUrl}${path}`;
  if (headers.Authorization && method === "GET") {
    url += `${path.includes("?") ? "&" : "?"}_t=${Date.now()}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
    keepalive,
  });

  const contentType = response.headers.get("content-type") || "";
  const json = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const message =
      (json && (json.message || json.error)) || `API error: ${response.status}`;
    throw new ApiError(String(message), response.status, json);
  }
  if (json === null) {
    throw new ApiError("Respons API bukan JSON", response.status);
  }
  return json as T;
}

/** Ambil `data` dari envelope `{ status, data }` / `{ success, data }`. */
export function unwrapData<T>(json: unknown): T {
  if (json && typeof json === "object" && "data" in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

/** Tampilkan toast lalu lempar ulang (untuk fungsi yang memang harus gagal). */
export const handleApiError = (error: unknown): never => {
  const message = error instanceof Error ? error.message : "Terjadi kesalahan";
  toast.error(message);
  throw error instanceof Error ? error : new Error(message);
};
