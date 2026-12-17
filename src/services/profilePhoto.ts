// ─── Foto profil & sampul ─────────────────────────────────────────────────────
// Disimpan di backend AniWan (POST /api/v2/auth/profile/photo), bukan Firebase
// Storage (butuh paket berbayar). Gambar diperkecil & dijadikan JPEG dulu di
// browser supaya unggahan kecil; backend memperbarui profil sekaligus.

import { uploadProfilePhoto } from "@/api/animeApi";

export type PhotoKind = "photo" | "cover";

const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_SIDE: Record<PhotoKind, number> = { photo: 512, cover: 1600 };

export class PhotoError extends Error {}

const loadImage = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new PhotoError("File bukan gambar yang bisa dibaca."));
    };
    img.src = url;
  });

/** Perkecil (sisi terpanjang ≤ maxSide) lalu jadikan JPEG. */
export async function compressImage(file: File, maxSide: number): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new PhotoError("Pilih file gambar (JPG, PNG, WebP).");
  if (file.size > MAX_INPUT_BYTES) throw new PhotoError("Ukuran gambar maksimal 10 MB.");
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Browser tidak bisa memproses gambar.");
  // PNG transparan → latar gelap, bukan hitam pekat acak.
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new PhotoError("Gagal memproses gambar."))), "image/jpeg", 0.85)
  );
}

/** Kompres lalu unggah; profil di server langsung diperbarui. Mengembalikan URL fotonya. */
export async function uploadProfileImage(file: File, kind: PhotoKind): Promise<string> {
  const blob = await compressImage(file, MAX_SIDE[kind]);
  return uploadProfilePhoto(kind, blob);
}
