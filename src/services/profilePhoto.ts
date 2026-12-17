// ─── Foto profil & sampul (Firebase Storage) ──────────────────────────────────
// Path sama dengan aplikasi (storage_service.dart): users/{uid}/profile_photo.jpg
// dan users/{uid}/cover_photo.jpg. Gambar diperkecil & dijadikan JPEG dulu di
// browser (seperti app yang mengompres sebelum upload).

import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/lib/firebase";

export type PhotoKind = "photo" | "cover";

const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_SIDE: Record<PhotoKind, number> = { photo: 512, cover: 1600 };
const FILE_NAME: Record<PhotoKind, string> = { photo: "profile_photo.jpg", cover: "cover_photo.jpg" };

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

/** Unggah foto akun sendiri; mengembalikan download URL untuk PATCH /auth/profile. */
export async function uploadProfileImage(uid: string, file: File, kind: PhotoKind): Promise<string> {
  if (!storage) throw new PhotoError("Penyimpanan foto belum dikonfigurasi di web ini.");
  const blob = await compressImage(file, MAX_SIDE[kind]);
  const objectRef = ref(storage, `users/${uid}/${FILE_NAME[kind]}`);
  await uploadBytes(objectRef, blob, { contentType: "image/jpeg" });
  return getDownloadURL(objectRef);
}
