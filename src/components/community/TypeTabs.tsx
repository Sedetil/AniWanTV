import { cn } from "@/lib/utils";
import type { ContentType } from "@/api/community";

/** Pilihan Anime / Komik di kepala baris beranda; jenis yang kosong tidak bisa dipilih. */
const TypeTabs = ({
  value,
  onChange,
  disabled,
}: {
  value: ContentType;
  onChange: (type: ContentType) => void;
  disabled: (type: ContentType) => boolean;
}) => (
  <div className="flex gap-1 rounded-full bg-muted/60 p-1" role="tablist">
    {(["anime", "komik"] as const).map((t) => (
      <button
        key={t}
        role="tab"
        aria-selected={value === t}
        disabled={disabled(t)}
        onClick={() => onChange(t)}
        className={cn(
          "rounded-full px-3 py-1 text-sm font-medium transition-colors disabled:opacity-40",
          value === t ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:text-foreground"
        )}
      >
        {t === "anime" ? "Anime" : "Komik"}
      </button>
    ))}
  </div>
);

export default TypeTabs;
