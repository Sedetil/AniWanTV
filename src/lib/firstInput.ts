const TYPES = ["pointerdown", "pointermove", "touchstart", "keydown", "scroll"] as const;

/**
 * Jalankan sekali begitu pengunjung mulai memakai halaman (menggeser, menyentuh, mengetik).
 * Untuk unduhan yang belum diperlukan saat halaman dibuka. Mengembalikan fungsi pembatal.
 */
export function onFirstInput(callback: () => void): () => void {
  const stop = () => TYPES.forEach((type) => window.removeEventListener(type, run));
  const run = () => {
    stop();
    callback();
  };
  TYPES.forEach((type) => window.addEventListener(type, run, { passive: true }));
  return stop;
}
