/** URL halaman nonton: /watch/<animeId>?ep=<episodeId> (episodeId berisi "$"). */
export const watchPath = (animeId: string, episodeId: string) =>
  `/watch/${encodeURIComponent(animeId)}?ep=${encodeURIComponent(episodeId)}`;

/** Nilai `ep` untuk "episode terbaru"; halaman nonton menggantinya dengan ID aslinya. */
export const LATEST_EPISODE = "latest";
