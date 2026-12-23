const HOSTS = new Set(["ani-me.web.id", "firebasestorage.googleapis.com"]);

/**
 * Foto user lain hanya dimuat dari host yang dipercaya (sama dengan aplikasi dan
 * firestore.rules). URL bebas membuat browser setiap penonton menghubungi server pengirimnya.
 */
export function safePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const url = new URL(raw);
    const trusted = HOSTS.has(url.hostname) || /^[a-z0-9-]+\.googleusercontent\.com$/.test(url.hostname);
    return url.protocol === "https:" && !url.username && !url.password && trusted ? raw : null;
  } catch {
    return null;
  }
}
