// Batas umur (PG-13, R, …) dan skor penonton (0–10) adalah dua hal berbeda.

const AGE_LABELS: Record<string, string> = {
  G: "Semua umur",
  PG: "7+",
  "PG-13": "13+",
  R: "17+",
  "R+": "18+",
  RX: "18+",
};

/** "PG-13 - Teens 13 or older" → "13+" (sama dengan aplikasi). Null bila bukan batas umur. */
export const ageLabel = (rating?: string | null): string | null =>
  AGE_LABELS[(rating ?? "").split(" - ")[0].trim().toUpperCase()] ?? null;

/** R+ dan Rx, sama dengan aplikasi. */
export const isAdultRating = (rating?: string | null) => ageLabel(rating) === "18+";

/** Skor 0–10; null bila kosong ("?", "N/A", 0). */
export const scoreLabel = (score?: string | number | null): string | null => {
  const value = Number(score);
  return value > 0 && value <= 10 ? String(score).trim() : null;
};
