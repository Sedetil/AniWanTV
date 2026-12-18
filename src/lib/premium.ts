/**
 * Status premium dari dokumen Firestore `users/{uid}`, sama dengan aturan backend
 * (isPremiumByFirestore). `is_premium` tidak pernah diubah otomatis saat masa
 * premium habis, jadi selalu bandingkan tanggal kedaluwarsanya.
 */
type DateLike = { toDate?: () => Date } | Date | string | number | null | undefined;

const toDate = (value: DateLike): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === "object" && typeof value.toDate === "function") return value.toDate();
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
};

export function premiumExpiryOf(d: Record<string, unknown> | undefined): Date | null {
  if (!d || d.premium_type === "lifetime") return null;
  return toDate((d.premium_expiry ?? d.premium_until ?? d.premium_expires_at) as DateLike);
}

export function isPremiumActive(d: Record<string, unknown> | undefined, now = Date.now()): boolean {
  if (!d || (d.is_premium !== true && d.is_premium !== 1)) return false;
  if (d.premium_type === "lifetime") return true;
  const expiry = premiumExpiryOf(d);
  return expiry === null || expiry.getTime() > now;
}
