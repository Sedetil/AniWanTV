import { ArrowDownNarrowWide, ArrowUpWideNarrow, LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ListPrefs } from "@/hooks/useListPrefs";

/** Tombol urutan dan tampilan untuk daftar episode / chapter. */
const ListControls = ({
  layout,
  newestFirst,
  onChange,
  className,
}: ListPrefs & { onChange: (change: Partial<ListPrefs>) => void; className?: string }) => {
  const orderLabel = newestFirst ? "Terbaru dulu" : "Terlama dulu";
  const layoutLabel = layout === "grid" ? "Tampilan grid" : "Tampilan list";
  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className={cn("shrink-0", className)}
        onClick={() => onChange({ newestFirst: !newestFirst })}
        aria-label={`Urutan: ${orderLabel}. Klik untuk membalik.`}
        title={orderLabel}
      >
        {newestFirst ? <ArrowUpWideNarrow className="h-4 w-4" /> : <ArrowDownNarrowWide className="h-4 w-4" />}
      </Button>
      <Button
        variant="outline"
        size="icon"
        className={cn("shrink-0", className)}
        onClick={() => onChange({ layout: layout === "grid" ? "list" : "grid" })}
        aria-label={`${layoutLabel}. Klik untuk mengganti.`}
        title={layoutLabel}
      >
        {layout === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
      </Button>
    </>
  );
};

export default ListControls;
