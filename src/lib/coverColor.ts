// Warna dominan dari gambar cover (untuk latar hero yang mengikuti cover).
// Butuh CDN gambar yang mengirim header CORS; bila tidak, kembalikan null
// dan pemanggil memakai warna cadangan.

export type RGB = [number, number, number];

const cache = new Map<string, Promise<RGB | null>>();

/** Rata-rata berbobot saturasi: warna "khas" cover, bukan abu-abu hasil campuran. */
function dominantColor(img: HTMLImageElement): RGB | null {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size); // melempar bila gambar "tainted"

  let r = 0, g = 0, b = 0, total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const pr = data[i], pg = data[i + 1], pb = data[i + 2];
    const max = Math.max(pr, pg, pb);
    const min = Math.min(pr, pg, pb);
    const light = (max + min) / 2;
    if (light < 18 || light > 240) continue; // abaikan hitam/putih murni
    const sat = max === 0 ? 0 : (max - min) / max;
    const w = 0.15 + sat * sat * 2;
    r += pr * w;
    g += pg * w;
    b += pb * w;
    total += w;
  }
  if (!total) return null;
  return [Math.round(r / total), Math.round(g / total), Math.round(b / total)];
}

/** Ambil (dan cache) warna dominan sebuah URL gambar. */
export function getCoverColor(url: string): Promise<RGB | null> {
  if (!url) return Promise.resolve(null);
  if (!cache.has(url)) {
    cache.set(
      url,
      new Promise<RGB | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.decoding = "async";
        img.onload = () => {
          try {
            resolve(dominantColor(img));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = url;
      })
    );
  }
  return cache.get(url)!;
}

/**
 * Sesuaikan warna untuk latar gelap: kecerahan dibatasi supaya teks putih tetap
 * terbaca, saturasi sedikit dinaikkan supaya tidak pudar.
 */
export function toBackdrop([r, g, b]: RGB): RGB {
  const max = Math.max(r, g, b) || 1;
  const target = 78; // kanal tertinggi maks ±78 → warna gelap, teks putih tetap kontras
  const scale = Math.min(1, target / max);
  const avg = (r + g + b) / 3;
  const boost = (c: number) => Math.max(0, Math.min(255, (avg + (c - avg) * 1.4) * scale));
  return [Math.round(boost(r)), Math.round(boost(g)), Math.round(boost(b))];
}

export const rgb = ([r, g, b]: RGB, alpha = 1) => `rgba(${r}, ${g}, ${b}, ${alpha})`;
