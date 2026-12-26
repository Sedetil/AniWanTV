import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "./button";
import { getCoverColor, rgb, toBackdrop, type RGB } from "@/lib/coverColor";
import { TopAnime, LatestAnime, LatestComic, PopularComic } from "@/api/animeApi";
import { comicPath } from "@/lib/comicRoutes";

interface Carousel3DProps {
  items: (TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic)[];
  autoSlide?: boolean;
  autoSlideInterval?: number;
  className?: string;
}

const Carousel3D: React.FC<Carousel3DProps> = ({
  items,
  autoSlide = true,
  autoSlideInterval = 5000,
  className = "",
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  // Berhenti bergeser bila dijeda atau perangkat meminta gerakan dikurangi.
  const reducedMotion = useReducedMotion();
  const [pausedByUser, setPausedByUser] = useState<boolean | null>(null);
  const paused = pausedByUser ?? Boolean(reducedMotion);
  // Warna latar mengikuti warna dominan cover yang sedang tampil.
  const [tint, setTint] = useState<RGB>(FALLBACK_TINT);

  useEffect(() => {
    let alive = true;
    const url = items[currentIndex]?.image_url;
    getCoverColor(url && url !== "N/A" ? url : "").then((c) => {
      if (alive) setTint(c ? toBackdrop(c) : FALLBACK_TINT);
    });
    // Siapkan warna slide berikutnya supaya transisinya langsung.
    const next = items[(currentIndex + 1) % items.length]?.image_url;
    if (next && next !== "N/A") void getCoverColor(next);
    return () => {
      alive = false;
    };
  }, [currentIndex, items]);

  // Auto-slide: timer diulang tiap kali slide berganti (termasuk klik manual)
  useEffect(() => {
    if (!autoSlide || paused || items.length <= 1) return;

    const interval = setInterval(() => {
      setDirection(1);
      setCurrentIndex((prevIndex) => (prevIndex + 1) % items.length);
    }, autoSlideInterval);

    return () => clearInterval(interval);
  }, [autoSlide, paused, autoSlideInterval, items.length, currentIndex]);

  const handlePrevious = () => {
    setDirection(-1);
    setCurrentIndex((prevIndex) => (prevIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    setDirection(1);
    setCurrentIndex((prevIndex) => (prevIndex + 1) % items.length);
  };

  const handleDotClick = (index: number) => {
    setDirection(index > currentIndex ? 1 : -1);
    setCurrentIndex(index);
  };

  // Check if item is anime or comic and its type
  const getItemType = (item: TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic) => {
    const isTopAnime = "rating" in item && !("type" in item);
    const isLatestAnime = "episode" in item && !("rating" in item);
    const isLatestComic = "type" in item && "latest_chapter" in item;
    const isPopularComic = "type" in item && "author" in item;

    if (isLatestComic || isPopularComic) return "comic";
    if (isLatestAnime) return "latest-anime";
    return "top-anime";
  };

  // Get item URL based on type
  const getItemUrl = (item: TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic) => {
    const type = getItemType(item);
    if (type === "comic") {
      const comicItem = item as LatestComic & { rating: string } | PopularComic;
      return comicPath(comicItem.url);
    }
    return item.url;
  };

  // Get item title based on type
  const getItemTitle = (item: TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic) => {
    return item.title;
  };

  // Get item image URL based on type
  const getItemImage = (item: TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic) => {
    return (item as TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic).image_url;
  };

  // Get item metadata based on type
  const getItemMetadata = (item: TopAnime | LatestAnime | (LatestComic & { rating: string }) | PopularComic) => {
    const type = getItemType(item);
    const metadata = [];

    if (type === "top-anime" && (item as TopAnime).rating && (item as TopAnime).rating !== "N/A") {
      metadata.push({
        icon: (
          <svg
            className="w-4 h-4 text-yellow-500"
            fill="currentColor"
            viewBox="0 0 20 20"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
          </svg>
        ),
        text: (item as TopAnime).rating,
      });
    }

    if (type === "latest-anime") {
      if ((item as LatestAnime).views && (item as LatestAnime).views !== "N/A") {
        metadata.push({
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          ),
          text: (item as LatestAnime).views,
        });
      }

      if ((item as LatestAnime).duration && (item as LatestAnime).duration !== "N/A") {
        metadata.push({
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          ),
          text: (item as LatestAnime).duration,
        });
      }
    }

    if (type === "comic") {
      const comicItem = item as (LatestComic & { rating: string }) | PopularComic;
      const isPopularComic = "author" in comicItem;
      
      // Add rating for comics if available
      if (
        (isPopularComic && (comicItem as PopularComic).rating && (comicItem as PopularComic).rating !== "N/A") ||
        (!isPopularComic && (comicItem as LatestComic & { rating: string }).rating && (comicItem as LatestComic & { rating: string }).rating !== "N/A")
      ) {
        metadata.push({
          icon: (
            <svg
              className="w-4 h-4 text-yellow-500"
              fill="currentColor"
              viewBox="0 0 20 20"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
            </svg>
          ),
          text: isPopularComic ? (comicItem as PopularComic).rating : (comicItem as LatestComic & { rating: string }).rating,
        });
      }

      // Add author for popular comics
      if (isPopularComic && (comicItem as PopularComic).author) {
        metadata.push({
          icon: (
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
          ),
          text: (comicItem as PopularComic).author,
        });
      }

      // Add type for all comics
      metadata.push({
        icon: (
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
            />
          </svg>
        ),
        text: (comicItem as LatestComic).type,
      });

      // Add specific metadata for latest comics
      if (!isPopularComic) {
        const latestComic = comicItem as LatestComic;
        if (latestComic.is_hot) {
          metadata.push({
            icon: <span className="text-xs">🔥</span>,
            text: "Hot",
          });
        }

        if (latestComic.is_colored) {
          metadata.push({
            icon: <span className="text-xs">🎨</span>,
            text: "Colored",
          });
        }
      }

      // Add rank for popular comics
      if (isPopularComic && (comicItem as PopularComic).rank && (comicItem as PopularComic).rank !== "N/A") {
        metadata.push({
          icon: null,
          text: `Peringkat ${(comicItem as PopularComic).rank}`,
        });
      }
    }

    if ((item as any).rank && (item as any).rank !== "N/A") {
      metadata.push({
        icon: null,
        text: `Peringkat ${(item as any).rank}`,
      });
    }

    return metadata;
  };

  if (items.length === 0) {
    return null;
  }

  const item = items[currentIndex];
  const image = getItemImage(item) && getItemImage(item) !== "N/A" ? getItemImage(item) : "";
  const isComic = getItemType(item) === "comic";
  const metadata = getItemMetadata(item);
  const colorTransition = { transition: "background-color 900ms ease" };

  return (
    <div className={`relative ${className}`}>
      {/* Latar seluruh halaman: cover yang sama diburamkan, diam di tempat saat di-scroll,
          dan ikut berganti bersama slide. -z-10 → selalu di belakang konten halaman. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        style={{ ...colorTransition, backgroundColor: rgb(tint) }}
      >
        <AnimatePresence initial={false}>
          {image && (
            <motion.img
              key={`bg-${currentIndex}`}
              src={image}
              alt=""
              className="absolute inset-0 h-full w-full scale-110 object-cover object-[center_22%] blur-3xl saturate-150"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 1.1, ease: "easeOut" } }}
              exit={{ opacity: 0, transition: { duration: 1.1, ease: "easeIn" } }}
            />
          )}
        </AnimatePresence>
        {/* Diredupkan supaya kartu & teks di atasnya tetap terbaca (terang: lebih pucat) */}
        <div className="absolute inset-0 bg-background/80 dark:bg-black/60" />
      </div>

      <div className="relative h-[78vh] min-h-[480px] w-full overflow-hidden md:h-[86vh]">
        {/* Pudar dipasang di pembungkus yang TIDAK di-zoom, jadi selalu transparan penuh tepat
            di tepi bawah hero → menyatu mulus dengan latar blur halaman, tanpa garis batas. */}

        {/* 1) Versi blur cover (sama seperti latar halaman), memudar ke latar halaman */}
        <div
          className="absolute inset-0"
          style={{ maskImage: "linear-gradient(to bottom, black 50%, rgba(0,0,0,0.5) 75%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, black 50%, rgba(0,0,0,0.5) 75%, transparent 100%)" }}
        >
          <AnimatePresence initial={false}>
            {image && (
              <motion.img
                key={`blur-${currentIndex}`}
                src={image}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full scale-110 object-cover object-[center_22%] blur-3xl saturate-150"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.8, ease: "easeOut" } }}
                exit={{ opacity: 0, transition: { duration: 0.6, ease: "easeIn" } }}
              />
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-background/80 dark:bg-black/60" />
        </div>

        {/* 2) Cover tajam penuh, memudar ke versi blur-nya */}
        <div
          className="absolute inset-0"
          style={{ maskImage: "linear-gradient(to bottom, black 40%, rgba(0,0,0,0.75) 55%, rgba(0,0,0,0.3) 72%, transparent 88%)", WebkitMaskImage: "linear-gradient(to bottom, black 40%, rgba(0,0,0,0.75) 55%, rgba(0,0,0,0.3) 72%, transparent 88%)" }}
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={currentIndex}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.8, ease: "easeOut" } }}
              exit={{ opacity: 0, transition: { duration: 0.6, ease: "easeIn" } }}
            >
              {image && (
                <motion.img
                  src={image}
                  alt={getItemTitle(item)}
                  initial={{ scale: 1.08 }}
                  animate={{ scale: 1, transition: { duration: 6, ease: "easeOut" } }}
                  className="absolute inset-0 h-full w-full object-cover object-[center_22%]"
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* 3) Bayangan untuk teks (kiri & atas), ikut memudar ke bawah */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to right, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.25) 40%, transparent 65%), linear-gradient(to bottom, rgba(0,0,0,0.35), transparent 20%)",
            maskImage: "linear-gradient(to bottom, black 60%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, black 60%, transparent 100%)",
          }}
        />

        {/* Konten */}
        <div className="relative z-10 container mx-auto flex h-full items-end px-4 pb-20 md:px-6 md:pb-28">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentIndex}
              className="max-w-xl text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.55)]"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.45, delay: 0.15 } }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
            >
              <h1 className="mb-3 line-clamp-3 text-3xl font-extrabold leading-tight drop-shadow-lg md:text-5xl">
                {getItemTitle(item)}
              </h1>

              {metadata.length > 0 && (
                <div className="mb-6 flex flex-wrap items-center gap-y-1 text-sm font-semibold text-white/85 md:text-base">
                  {metadata.map((meta, index) => (
                    <span key={index} className="flex items-center">
                      {index > 0 && <span className="mx-3 h-4 w-px bg-white/35" aria-hidden />}
                      {meta.icon && <span className="mr-1.5">{meta.icon}</span>}
                      {meta.text}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-3">
                <Link
                  to={getItemUrl(item)}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white [text-shadow:none] px-6 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.03] md:h-14 md:px-7 md:text-base"
                >
                  {isComic ? <BookOpen className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                  {isComic ? "Baca sekarang" : "Tonton sekarang"}
                </Link>
                <span className="rounded-full border border-white/25 bg-black/25 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur-sm">
                  {isComic ? "Komik" : "Anime"}
                </span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigasi: panah (desktop) + indikator garis di kanan bawah */}
        {items.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Slide sebelumnya"
              className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/25 text-white backdrop-blur-sm hover:bg-black/45 hover:text-white md:inline-flex"
              onClick={handlePrevious}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Slide berikutnya"
              className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/25 text-white backdrop-blur-sm hover:bg-black/45 hover:text-white md:inline-flex"
              onClick={handleNext}
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
            {/* Area sentuh indikator lebih tinggi dari garisnya supaya mudah ditekan. */}
            <div className="absolute bottom-[1.125rem] right-3 z-20 flex items-center md:bottom-[2.125rem] md:right-7">
              {autoSlide && (
                <button
                  type="button"
                  onClick={() => setPausedByUser(!paused)}
                  aria-label={paused ? "Putar slide otomatis" : "Jeda slide otomatis"}
                  className="mr-1 flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                >
                  {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5 fill-current" />}
                </button>
              )}
              {items.map((_, index) => (
                <button
                  key={index}
                  onClick={() => handleDotClick(index)}
                  className="group flex h-8 items-center px-1"
                  aria-label={`Buka slide ${index + 1}`}
                  aria-current={currentIndex === index ? "true" : undefined}
                >
                  <span
                    className={`h-1 rounded-full transition-all duration-300 ${
                      currentIndex === index ? "w-8 bg-white" : "w-4 bg-white/40 group-hover:bg-white/70"
                    }`}
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/** Warna cadangan bila warna cover tidak bisa dibaca (gelap kemerahan, senada tema). */
const FALLBACK_TINT: RGB = [48, 22, 24];

export default Carousel3D;