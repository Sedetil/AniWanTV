import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  continueDetail,
  continueHref,
  getContinueList,
  type ContinueItem,
} from "@/services/continueList";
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
  // Scroll bar disembunyikan; di desktop diganti tombol ‹ › yang hanya tampil bila
  // masih ada kartu ke arah itu. Di HP cukup digeser (kartu terpotong = bisa digeser).
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener("scroll", updateArrows, { passive: true });
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      ro.disconnect();
    };
  }, [updateArrows, items?.length, isLoading]);

  const scrollByPage = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (el)
      el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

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

      <div className="relative">
        <ArrowButton
          dir={-1}
          visible={canLeft}
          onClick={() => scrollByPage(-1)}
        />
        <ArrowButton
          dir={1}
          visible={canRight}
          onClick={() => scrollByPage(1)}
        />
        <div
          ref={scrollerRef}
          className="flex gap-3 md:gap-4 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {isLoading
            ? Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="w-36 sm:w-40 md:w-44 shrink-0">
                  <Skeleton className="aspect-[3/4] w-full rounded-lg" />
                  <Skeleton className="h-4 w-3/4 mt-2" />
                  <Skeleton className="h-3 w-1/2 mt-1" />
                </div>
              ))
            : items!.map((item) => <ContinueCard key={item.key} item={item} />)}
        </div>
      </div>
    </section>
  );
};

/** Tombol geser (desktop saja), sejajar tengah poster. */
const ArrowButton = ({
  dir,
  visible,
  onClick,
}: {
  dir: -1 | 1;
  visible: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={dir < 0 ? "Geser ke kiri" : "Geser ke kanan"}
    tabIndex={visible ? 0 : -1}
    aria-hidden={!visible}
    className={`absolute top-[calc(50%-1.75rem)] z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-sm transition-opacity hover:bg-primary md:flex ${
      dir < 0 ? "-left-3" : "-right-3"
    } ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
  >
    <i
      className={`fas ${dir < 0 ? "fa-chevron-left" : "fa-chevron-right"} text-sm`}
    ></i>
  </button>
);

/** Satu kartu progres; `className` mengganti lebar bawaan baris horizontal. */
export const ContinueCard = ({
  item,
  className = "w-36 sm:w-40 md:w-44 shrink-0 snap-start",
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
          <img
            src={cover.src}
            alt=""
            loading="lazy"
            onError={cover.onError}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <i
              className={`fas ${item.type === "anime" ? "fa-play" : "fa-book-open"} text-2xl`}
            ></i>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
          {item.type === "anime" ? "Anime" : "Komik"}
        </span>
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow-lg">
            <i
              className={`fas ${item.type === "anime" ? "fa-play" : "fa-book-open"} text-sm`}
            ></i>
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
