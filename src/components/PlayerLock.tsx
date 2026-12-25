import { useEffect, useState } from "react";
import { Lock } from "lucide-react";

/**
 * Layar pemutar terkunci: semua sentuhan ditahan supaya video tidak terpencet.
 * Tap memunculkan tombol buka kunci selama beberapa detik.
 */
const PlayerLock = ({ onUnlock }: { onUnlock: () => void }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <div
      data-player-lock
      className="absolute inset-0 z-50 flex items-center justify-start pl-4"
      onClick={(e) => {
        e.stopPropagation();
        setVisible((v) => !v);
      }}
    >
      {visible && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUnlock();
          }}
          className="flex h-12 items-center gap-2 rounded-full bg-black/70 px-5 text-sm font-semibold text-white ring-1 ring-white/30"
        >
          <Lock className="h-5 w-5" /> Buka kunci
        </button>
      )}
    </div>
  );
};

export default PlayerLock;
