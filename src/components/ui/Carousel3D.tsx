import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { m as motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import GenreBadges from "@/components/GenreBadges";
import { useHeroDetails, type HeroItem } from "@/hooks/useHeroDetails";
import { getCoverColor, rgb, toBackdrop, type RGB } from "@/lib/coverColor";
import { onFirstInput } from "@/lib/firstInput";
import { heroImage, heroWidth, resized } from "@/lib/images";
import { cn } from "@/lib/utils";

interface Carousel3DProps {
  items: HeroItem[];
  autoSlide?: boolean;
  autoSlideInterval?: number;
  className?: string;
}

const MAX_GENRES = 4;

// Bukan <Button>: animasi skalanya menimpa -translate-y-1/2, jadi panah melompat turun saat disorot.
const arrowClass =
  "absolute top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white shadow-lg ring-1 ring-white/20 backdrop-blur-sm transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex";

const Carousel3D = ({ items, autoSlide = true, autoSlideInterval = 7000, className = "" }: Carousel3DProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  // Berhenti bergeser bila dijeda atau perangkat meminta gerakan dikurangi.
  const reducedMotion = useReducedMotion();
  const [pausedByUser, setPausedByUser] = useState<boolean | null>(null);
  const paused = pausedByUser ?? Boolean(reducedMotion);
  // Mulai bergeser setelah pengunjung menyentuh halaman; sebelumnya gambar slide lain tidak
  // perlu diunduh.
  const [active, setActive] = useState(false);
  useEffect(() => onFirstInput(() => setActive(true)), []);
  // Gambar yang versi kecilnya gagal dimuat: dipakai alamat aslinya.
  const [originals, setOriginals] = useState<Record<string, boolean>>({});
  const [sharpWidth] = useState(heroWidth);
  // Teksnya sedang dibaca: slide menunggu.
  const [hovered, setHovered] = useState(false);
  // Gambar tegak (cover komik, poster) tidak dipotong melebar di layar lebar.
  const [portraits, setPortraits] = useState<Record<string, boolean>>({});
  // Warna latar mengikuti warna dominan cover yang sedang tampil.
  const [tint, setTint] = useState<RGB>(FALLBACK_TINT);

  useEffect(() => {
    let alive = true;
    getCoverColor(tiny(items[currentIndex]?.image)).then((c) => {
      if (alive) setTint(c ? toBackdrop(c) : FALLBACK_TINT);
    });
    // Siapkan warna slide berikutnya supaya transisinya langsung.
    const next = items[(currentIndex + 1) % items.length]?.image;
    if (next && active) void getCoverColor(tiny(next));
    return () => {
      alive = false;
    };
  }, [currentIndex, items, active]);

  const currentImage = items[currentIndex]?.image;
  const nextImage = items[(currentIndex + 1) % items.length]?.image;
  // Baca bentuk gambar slide ini dan berikutnya dari versi kecilnya; gambar tajam slide
  // berikutnya dimuat lebih dulu.
  useEffect(() => {
    for (const url of new Set([currentImage, active ? nextImage : undefined])) {
      if (!url) continue;
      const img = new Image();
      img.onload = () => setPortraits((prev) => ({ ...prev, [url]: img.naturalHeight > img.naturalWidth }));
      img.onerror = () => {
        if (img.src !== url) img.src = url;
      };
      img.src = tiny(url);
    }
    if (active && nextImage) new Image().src = heroImage(nextImage, sharpWidth);
  }, [currentImage, nextImage, active, sharpWidth]);

  // Auto-slide: timer diulang tiap kali slide berganti (termasuk klik manual)
  useEffect(() => {
    if (!autoSlide || !active || paused || hovered || items.length <= 1) return;

    const interval = setInterval(() => {
      setDirection(1);
      setCurrentIndex((prevIndex) => (prevIndex + 1) % items.length);
    }, autoSlideInterval);

    return () => clearInterval(interval);
  }, [autoSlide, active, paused, hovered, autoSlideInterval, items.length, currentIndex]);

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

  const details = useHeroDetails(items[currentIndex]);
  // Genre & sinopsis slide berikutnya disiapkan supaya langsung tampil.
  useHeroDetails(items[(currentIndex + 1) % items.length]);

  if (items.length === 0) {
    return null;
  }

  const item = items[currentIndex];
  const image = item.image && item.image !== "N/A" ? item.image : "";
  const sharp = originals[image] ? image : heroImage(image, sharpWidth);
  const blurred = originals[image] ? image : tiny(image);
  const showOriginal = () => !originals[image] && setOriginals((prev) => ({ ...prev, [image]: true }));
  const isComic = item.kind === "comic";
  const portrait = portraits[image] ?? isComic;
  const genres = details.genres.slice(0, MAX_GENRES);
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
              src={blurred}
              onError={showOriginal}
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
          style={{ maskImage: "linear-gradient(to bottom, black 68%, rgba(0,0,0,0.6) 84%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, black 68%, rgba(0,0,0,0.6) 84%, transparent 100%)" }}
        >
          <AnimatePresence initial={false}>
            {image && (
              <motion.img
                key={`blur-${currentIndex}`}
                src={blurred}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full scale-110 object-cover object-[center_22%] blur-3xl saturate-150"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.8, ease: "easeOut" } }}
                exit={{ opacity: 0, transition: { duration: 0.6, ease: "easeIn" } }}
              />
            )}
          </AnimatePresence>
          {/* Selalu gelap, juga di tema terang: teks di atasnya putih. */}
          <div className="absolute inset-0 bg-black/60" />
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
                  src={sharp}
                  onError={showOriginal}
                  fetchPriority="high"
                  alt=""
                  initial={{ scale: 1.08 }}
                  animate={{ scale: 1, transition: { duration: 6, ease: "easeOut" } }}
                  className={cn("absolute inset-0 h-full w-full object-cover object-[center_22%]", portrait && "md:hidden")}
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

        {/* HP: teks menimpa gambar selebar layar, jadi bagian bawahnya digelapkan juga. */}
        <div
          className="absolute inset-0 md:hidden"
          style={{ background: "linear-gradient(to top, transparent 0%, rgba(0,0,0,0.55) 18%, rgba(0,0,0,0.5) 45%, transparent 72%)" }}
        />

        {/* Konten */}
        <div className="relative z-10 container mx-auto flex h-full items-end justify-between gap-10 px-4 pb-20 md:px-16 md:pb-28">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentIndex}
              className="min-w-0 max-w-xl text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.55)]"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.45, delay: 0.15 } }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
            >
              <h1 className="mb-3 line-clamp-2 text-3xl font-extrabold leading-tight drop-shadow-lg md:line-clamp-3 md:text-5xl md:leading-tight">
                {item.title}
              </h1>

              <div className="mb-3 flex flex-wrap items-center gap-y-1 text-sm font-semibold text-white/85 md:text-base">
                {details.rating && (
                  <span className="flex items-center">
                    <Star className="mr-1.5 h-4 w-4 fill-current text-yellow-500" aria-hidden />
                    <span className="sr-only">Skor </span>
                    {details.rating}
                  </span>
                )}
                {item.facts.map((fact, index) => (
                  <span key={fact} className="flex items-center">
                    {(index > 0 || details.rating) && <span className="mx-3 h-4 w-px bg-white/35" aria-hidden />}
                    {fact}
                  </span>
                ))}
              </div>

              {details.loading ? (
                <div className="mb-6 animate-pulse" aria-hidden>
                  <div className="mb-3 h-6 w-56 rounded-full bg-white/15" />
                  <div className="h-[2.875rem] w-full rounded-md bg-white/15 md:h-[3.25rem]" />
                </div>
              ) : (
                <>
                  {/* Tingginya tetap, juga bila genre atau sinopsisnya pendek: judul di atasnya tidak bergeser. */}
                  <div className="mb-3 flex h-6 flex-wrap gap-2 overflow-hidden [text-shadow:none]">
                    <GenreBadges
                      kind={isComic ? "comic" : "anime"}
                      names={genres}
                      variant="outline"
                      className="border-white/25 bg-black/35 font-medium text-white/90 backdrop-blur-sm transition-colors hover:bg-black/60"
                    />
                  </div>
                  <div className="mb-6 h-[2.875rem] md:h-[3.25rem]">
                    <p className="line-clamp-2 text-sm leading-relaxed text-white/85 md:text-base md:leading-relaxed">
                      {details.description}
                    </p>
                  </div>
                </>
              )}

              <Link
                to={item.url}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white [text-shadow:none] px-6 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.03] md:h-14 md:px-7 md:text-base"
              >
                {isComic ? <BookOpen className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                {isComic ? "Baca sekarang" : "Tonton sekarang"}
              </Link>
            </motion.div>
          </AnimatePresence>

          {/* Gambar tegak di layar lebar: cover utuh di kanan, latarnya versi blur. */}
          <AnimatePresence mode="wait" initial={false}>
            {portrait && image && (
              <motion.img
                key={image}
                src={sharp}
                onError={showOriginal}
                alt=""
                className="hidden aspect-[2/3] h-[min(62%,30rem)] shrink-0 rounded-xl object-cover shadow-2xl shadow-black/60 ring-1 ring-white/15 md:block"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0, transition: { duration: 0.45, delay: 0.1 } }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
              />
            )}
          </AnimatePresence>
        </div>

        {/* Navigasi: panah (desktop) + indikator garis di kanan bawah */}
        {items.length > 1 && (
          <>
            <button type="button" aria-label="Slide sebelumnya" className={cn(arrowClass, "left-3")} onClick={handlePrevious}>
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
            <button type="button" aria-label="Slide berikutnya" className={cn(arrowClass, "right-3")} onClick={handleNext}>
              <ChevronRight className="h-6 w-6" aria-hidden />
            </button>
            {/* Area sentuh indikator lebih tinggi dari garisnya supaya mudah ditekan. */}
            <div className="absolute bottom-[1.125rem] right-3 z-20 flex items-center md:bottom-[2.125rem] md:right-7">
              {autoSlide && (
                <button
                  type="button"
                  onClick={() => setPausedByUser(!paused)}
                  aria-label={paused ? "Putar slide otomatis" : "Jeda slide otomatis"}
                  className="mr-1 flex h-8 w-8 items-center justify-center rounded-full text-foreground/70 transition-colors hover:text-foreground"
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
                      currentIndex === index ? "w-8 bg-foreground" : "w-4 bg-foreground/40 group-hover:bg-foreground/70"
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

/** Versi sangat kecil, untuk latar yang diburamkan dan membaca warnanya. */
const tiny = (url?: string) => (url && url !== "N/A" ? resized(url, 64) : "");

/** Warna cadangan bila warna cover tidak bisa dibaca (gelap kemerahan, senada tema). */
const FALLBACK_TINT: RGB = [48, 22, 24];

export default Carousel3D;