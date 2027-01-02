import { useState } from "react";
import { Users, X } from "lucide-react";
import { WHATSAPP_GROUP_URL } from "@/lib/constants";

const CLOSED_KEY = "whatsapp-group-card-closed";

const wasClosed = () => {
  try {
    return localStorage.getItem(CLOSED_KEY) === "1";
  } catch {
    return false;
  }
};

/** Ajakan masuk grup di atas daftar obrolan. Sekali ditutup tidak muncul lagi. */
const WhatsAppGroupCard = () => {
  const [closed, setClosed] = useState(wasClosed);
  if (closed) return null;

  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(CLOSED_KEY, "1");
    } catch {
      // Penyimpanan diblokir browser: cukup tertutup selama halaman ini terbuka.
    }
  };

  return (
    <div className="flex items-center rounded-2xl border border-border/60 bg-card/60 transition-colors hover:bg-muted/50">
      <a
        href={WHATSAPP_GROUP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3"
      >
        <Users className="h-6 w-6 shrink-0 text-green-500" />
        <span className="min-w-0">
          <span className="block font-semibold">Gabung grup WhatsApp</span>
          <span className="block text-sm text-muted-foreground">Ngobrol anime dan info nobar. Nomor HP-mu terlihat di grup.</span>
        </span>
      </a>
      <button
        type="button"
        onClick={close}
        aria-label="Tutup ajakan grup WhatsApp"
        className="mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export default WhatsAppGroupCard;
