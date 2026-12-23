import { useState } from "react";

/**
 * Layar awal player sebelum diputar. Cuplikan mendatar mengisi penuh; poster tegak
 * ditaruh di tengah dengan latar versi buramnya, supaya tidak ada bidang hitam di sisi.
 */
const PlayerPoster = ({ poster, thumbnail }: { poster?: string; thumbnail?: string | null }) => {
  const [failed, setFailed] = useState<string | null>(null);

  if (thumbnail && failed !== thumbnail) {
    return (
      <img
        src={thumbnail}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(thumbnail)}
        className="pointer-events-none absolute inset-0 h-full w-full bg-black object-cover"
      />
    );
  }
  if (!poster) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-black" aria-hidden>
      <img src={poster} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-80 blur-lg" />
      <img src={poster} alt="" className="absolute inset-0 h-full w-full object-contain" />
    </div>
  );
};

export default PlayerPoster;
