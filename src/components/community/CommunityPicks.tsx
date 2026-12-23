import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Play, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { normalizeBookmarkId, useBookmarkState } from "@/services/bookmarks";
import { fetchTopRated, reviewContentId, type ContentType, type ReviewSummary } from "@/api/community";
import { useCover } from "@/hooks/useCover";

const href = (item: ReviewSummary) =>
  item.type === "anime" ? `/anime/${encodeURIComponent(item.id)}` : `/comic/${encodeURIComponent(item.id)}`;

/**
 * "Rekomendasi Komunitas": judul dengan rating tertinggi dari penonton AniWan.
 * Judul yang sudah ada di bookmark sendiri disaring, supaya isinya benar-benar hal baru.
 */
const CommunityPicks = () => {
  const [type, setType] = useState<ContentType>("anime");
  const anime = useQuery({ queryKey: ["topRated", "anime"], queryFn: () => fetchTopRated("anime", 24), staleTime: 5 * 60_000 });
  const komik = useQuery({ queryKey: ["topRated", "komik"], queryFn: () => fetchTopRated("komik", 24), staleTime: 5 * 60_000 });
  const bookmarks = useBookmarkState();

  const owned = useMemo(
    () => new Set(bookmarks.items.map((b) => `${b.type}:${reviewContentId(normalizeBookmarkId(b.id))}`)),
    [bookmarks.items]
  );
  const pick = (list?: ReviewSummary[]) => (list ?? []).filter((i) => !owned.has(`${i.type}:${i.id}`)).slice(0, 12);
  const lists = { anime: pick(anime.data), komik: pick(komik.data) };
  const loading = anime.isLoading || komik.isLoading;

  // Belum ada ulasan sama sekali: baris disembunyikan, bukan ditampilkan kosong.
  if (!loading && !lists.anime.length && !lists.komik.length) return null;
  const shown = lists[type].length ? type : type === "anime" ? "komik" : "anime";
  const items = lists[shown];

  return (
    <section aria-labelledby="picks-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="picks-heading" className="text-2xl md:text-3xl font-bold relative">
            Rekomendasi Komunitas
            <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">Rating tertinggi dari penonton & pembaca AniWan.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-muted/60 p-1" role="tablist">
          {(["anime", "komik"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={shown === t}
              disabled={!loading && !lists[t].length}
              onClick={() => setType(t)}
              className={cn(
                "rounded-full px-3 py-1 text-sm font-medium transition-colors disabled:opacity-40",
                shown === t ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:text-foreground"
              )}
            >
              {t === "anime" ? "Anime" : "Komik"}
            </button>
          ))}
        </div>
      </div>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-hide">
        {loading && !items.length
          ? Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-36 sm:w-40 md:w-44 shrink-0 rounded-lg" />
            ))
          : items.map((item) => <PickCard key={`${item.type}:${item.id}`} item={item} />)}
      </div>
    </section>
  );
};

const PickCard = ({ item }: { item: ReviewSummary }) => {
  const cover = useCover(item.type === "anime" ? "anime" : "comic", item.id, item.title, item.imageUrl);
  return (
    <Link to={href(item)} className="group w-36 sm:w-40 md:w-44 shrink-0 snap-start" aria-label={item.title}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        {cover.src ? (
          <img
            src={cover.src}
            alt=""
            loading="lazy"
            onError={cover.onError}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            {item.type === "anime" ? <Play className="h-6 w-6" /> : <BookOpen className="h-6 w-6" />}
          </div>
        )}
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
          <Star className="h-3 w-3 fill-amber-300 text-amber-300" aria-hidden />
          {item.average.toFixed(1)}
        </span>
        <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white/90">
          {item.count} ulasan
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-medium group-hover:text-primary">{item.title}</p>
    </Link>
  );
};

export default CommunityPicks;
