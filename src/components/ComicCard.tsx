import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Flame, Star } from "lucide-react";
import CoverImage from "@/components/CoverImage";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { COMIC_FLAGS, known, type ComicListInfo } from "@/lib/comicInfo";
import { chapterPath, comicPath, isShinigami } from "@/lib/comicRoutes";
import type { LatestComic, PopularComic } from "@/api/comics";

/** Kartu komik, desainnya sama dengan AnimeCard. Info yang tidak dikirim sumbernya tidak ditampilkan. */
const ComicCard = ({ comic, className }: { comic: LatestComic | PopularComic; className?: string }) => {
  const [imageError, setImageError] = useState(false);
  useEffect(() => setImageError(false), [comic.image_url]);

  const latest = "latest_chapter" in comic ? comic : null;
  // Server 2 mengirim "Latest" bila nomor chapternya tidak diketahui.
  const chapter = /\d/.test(latest?.latest_chapter ?? "") ? latest?.latest_chapter : null;
  const updated = known(latest?.update_time);
  const flag = latest ? COMIC_FLAGS[latest.type] : undefined;
  const rating = known(comic.rating);
  const rank = known(comic.rank);
  // Komik terbaru langsung membuka chapter barunya; tanpa alamat chapter, ke halaman detail.
  const target = latest?.chapter_url ? chapterPath(latest.chapter_url) : comicPath(comic.url);
  const listInfo: ComicListInfo = {
    // Server 2 menandai semua komiknya berwarna, jadi nilainya tidak bisa dipakai.
    colored: latest?.is_colored && !isShinigami(comic.url),
    hot: latest?.is_hot,
    rank: rank ?? undefined,
  };

  return (
    <div className={cn("group anime-card", className)}>
      <div className="relative aspect-[2/3] overflow-hidden bg-muted">
        <CoverImage
          src={imageError ? "/placeholder.svg" : comic.image_url}
          alt={comic.title}
          onError={() => setImageError(true)}
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <BookOpen className="h-4 w-4" />
          </span>
        </div>
        {chapter && (
          <Badge
            variant="secondary"
            className="absolute bottom-2 left-2 border-0 bg-black/80 px-2 text-xs font-semibold text-white hover:bg-black/80"
          >
            {chapter}
          </Badge>
        )}
        {rank && (
          <Badge variant="secondary" className="absolute right-2 top-2 bg-primary/80 text-xs font-medium">
            {rank}
          </Badge>
        )}
        {latest?.is_hot && (
          <span
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
            title="Sedang ramai"
          >
            <Flame className="h-3.5 w-3.5" />
          </span>
        )}
      </div>

      <div className="flex flex-col p-2">
        <h3 className="line-clamp-2 text-sm font-medium text-foreground/90 transition-colors group-hover:text-primary">
          {comic.title}
        </h3>
        {/* Satu baris saja supaya tidak padat; info lengkapnya ada di halaman detail. */}
        {latest ? (
          (flag || updated) && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {flag && (
                <>
                  <img src={flag} alt="" width={16} height={12} className="!h-3 !w-4 shrink-0 !scale-100" />
                  <span className="shrink-0">{latest.type}</span>
                </>
              )}
              {updated && <span className="ml-auto truncate">{updated}</span>}
            </p>
          )
        ) : (
          rating && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="h-3 w-3 text-yellow-500" fill="currentColor" />
              {rating}
            </p>
          )
        )}
      </div>

      <Link to={target} state={listInfo} className="absolute inset-0" aria-label={comic.title} />
    </div>
  );
};

export default ComicCard;
