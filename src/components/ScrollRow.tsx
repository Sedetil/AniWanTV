import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Lebar kartu yang seragam di semua baris geser beranda. */
export const ROW_CARD = "w-36 sm:w-40 md:w-44 shrink-0 snap-start";

/**
 * Baris kartu yang digeser ke samping. Scroll bar disembunyikan; di desktop diganti
 * tombol ‹ › yang hanya tampil bila masih ada kartu ke arah itu. Di HP cukup digeser
 * (kartu terpotong di tepi layar = masih ada lagi).
 */
const ScrollRow = ({ children }: { children: React.ReactNode }) => {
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
    el.addEventListener("scroll", updateArrows, { passive: true });
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      ro.disconnect();
    };
  }, [updateArrows]);
  // Isi baris berubah (selesai memuat, ganti tab): hitung ulang setelah tergambar, supaya
  // browser tidak dipaksa menghitung tata letak di tengah penyusunan halaman.
  useEffect(() => {
    const timer = setTimeout(updateArrows, 100);
    return () => clearTimeout(timer);
  }, [updateArrows, children]);

  const scrollByPage = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <ArrowButton dir={-1} visible={canLeft} onClick={() => scrollByPage(-1)} />
      <ArrowButton dir={1} visible={canRight} onClick={() => scrollByPage(1)} />
      <div
        ref={scrollerRef}
        className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 scrollbar-hide md:gap-4"
      >
        {children}
      </div>
    </div>
  );
};

/** Tombol geser (desktop saja), sejajar tengah poster. */
const ArrowButton = ({ dir, visible, onClick }: { dir: -1 | 1; visible: boolean; onClick: () => void }) => {
  const Icon = dir < 0 ? ChevronLeft : ChevronRight;
  return (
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
      <Icon className="h-5 w-5" />
    </button>
  );
};

export default ScrollRow;
