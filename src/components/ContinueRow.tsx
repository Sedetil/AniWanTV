import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BookOpen, Play } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import ScrollRow, { ROW_CARD } from "@/components/ScrollRow";
import {
  continueDetail,
  continueHref,
  getContinueList,
  type ContinueItem,
} from "@/services/continueList";
import CoverImage from "@/components/CoverImage";
import { useCover } from "@/hooks/useCover";

/**
 * Baris "Lanjutkan" di beranda: anime & komik terakhir dari semua perangkat.
 * Hanya untuk user yang login; disembunyikan bila belum ada progres.
 */
const ContinueRow = () => {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["continueList", user?.uid ?? "guest"],
    queryFn: () => getContinueList(20),
    enabled: Boolean(user),
    staleTime: 30_000,
    // Kembali ke tab setelah menonton di HP → daftar ikut diperbarui.
    refetchOnWindowFocus: true,
  });

  if (!user) return null;
  return <ContinueRowView items={data} isLoading={isLoading} />;
};

/** Tampilan baris (tanpa data fetching); null bila tidak ada isi. */
export const ContinueRowView = ({
  items,
  isLoading,
}: {
  items?: ContinueItem[];
  isLoading: boolean;
}) => {
  if (!isLoading && !items?.length) return null;
  return (
    <section aria-labelledby="continue-heading">
      <div className="flex items-end justify-between mb-6">
        <h2
          id="continue-heading"
          className="text-2xl md:text-3xl font-bold relative"
        >
          Lanjutkan
          <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
        </h2>
        <span className="text-xs text-muted-foreground">
          Tersinkron dengan aplikasi
        </span>
      </div>

      <ScrollRow>
        {isLoading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={ROW_CARD}>
                <Skeleton className="aspect-[3/4] w-full rounded-lg" />
                <Skeleton className="h-4 w-3/4 mt-2" />
                <Skeleton className="h-3 w-1/2 mt-1" />
              </div>
            ))
          : items!.map((item) => <ContinueCard key={item.key} item={item} />)}
      </ScrollRow>
    </section>
  );
};

/** Satu kartu progres; `className` mengganti lebar bawaan baris horizontal. */
export const ContinueCard = ({
  item,
  className = ROW_CARD,
}: {
  item: ContinueItem;
  className?: string;
}) => {
  // Poster dari CDN pihak ketiga bisa ditolak atau mati: dicarikan gantinya, atau ikon saja.
  const cover = useCover(item.type, item.anime?.animeId ?? item.comic?.comicId ?? "", item.title, item.image);
  return (
    <Link
      to={continueHref(item)}
      className={`group ${className}`}
      aria-label={`Lanjutkan ${item.title}, ${item.subtitle}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        {cover.src ? (
          <CoverImage
            src={cover.src}
            alt=""
            onError={cover.onError}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            {item.type === "anime" ? <Play className="h-6 w-6" /> : <BookOpen className="h-6 w-6" />}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
          {item.type === "anime" ? "Anime" : "Komik"}
        </span>
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow-lg">
            {item.type === "anime" ? <Play className="h-4 w-4 fill-current" /> : <BookOpen className="h-4 w-4" />}
          </span>
        </span>
        <div className="absolute bottom-2 left-2 right-2 text-[11px] font-medium text-white/90">
          {continueDetail(item)}
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-1 bg-white/20"
          aria-hidden="true"
        >
          <div
            className="h-full bg-primary"
            style={{ width: `${item.completed ? 100 : item.progress}%` }}
          />
        </div>
      </div>
      <p className="mt-2 line-clamp-1 text-sm font-medium group-hover:text-primary">
        {item.title}
      </p>
      <p className="text-xs text-muted-foreground">{item.subtitle}</p>
    </Link>
  );
};

export default ContinueRow;
