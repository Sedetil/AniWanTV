// ─── Ukuran gambar ───────────────────────────────────────────────────────────
// Sampul dari sumbernya berukuran besar (100–600 KB, JPG). wsrv.nl (layanan gambar gratis
// di jaringan Cloudflare) mengecilkannya ke lebar yang dibutuhkan dan mengubahnya ke WebP.
// Pemanggil wajib punya cadangan: bila wsrv.nl gagal, pakai alamat aslinya.

export function resized(url: string, width: number, quality = 75): string {
  if (!/^https?:\/\//.test(url)) return url;
  // we = gambar yang sudah lebih kecil tidak diperbesar.
  return `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${width}&we&output=webp&q=${quality}`;
}

const COVER_WIDTHS = [240, 360, 480];
export const coverSrcSet = (url: string) =>
  /^https?:\/\//.test(url) ? COVER_WIDTHS.map((w) => `${resized(url, w)} ${w}w`).join(", ") : undefined;

/** Lebar gambar banner beranda untuk layar ini. */
export const heroWidth = () => (window.innerWidth < 768 ? 1080 : 1600);

/**
 * Gambar banner. Yang dari cdn.anipixcdn.co diminta lewat alamat web ini (/hero, diteruskan ke
 * wsrv.nl oleh vercel.json) supaya browser tidak perlu membuka sambungan baru untuk gambar terbesar.
 * Aturannya sama dengan heroImage() di api/home.ts dan skrip di index.html.
 */
export function heroImage(url: string, width: number): string {
  const path = import.meta.env.PROD && url.match(/^https:\/\/cdn\.anipixcdn\.co\/([\w./-]+)$/)?.[1];
  return path ? `/hero/${width}/${path}` : resized(url, width);
}
