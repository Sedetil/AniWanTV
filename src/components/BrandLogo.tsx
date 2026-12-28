import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Logo AniWanTV: huruf "A" merah yang kaki kanannya berupa tombol play, dengan
 * sapuan putih (senada dengan ikon aplikasi Android). Desain yang sama dipakai
 * untuk /favicon.svg.
 */
export const BrandMark = ({ className }: { className?: string }) => {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="2 4 58 54" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-red`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff4d4d" />
          <stop offset="0.55" stopColor="#e50914" />
          <stop offset="1" stopColor="#a3000f" />
        </linearGradient>
      </defs>
      <path d="M8 54 L25.5 10.5 Q27.5 6.5 31 8.6 L33.5 10.2 L18.5 54 Z" fill={`url(#${id}-red)`} />
      <path
        d="M29 10.8 Q29 7.6 31.8 9.2 L55.4 29.4 Q58 31.6 55.4 33.8 L31.8 54 Q29 55.6 29 52.4 Z"
        fill={`url(#${id}-red)`}
      />
      <path
        d="M36.5 24.5 Q36.5 22.6 38.2 23.6 L47.2 30.3 Q48.6 31.4 47.2 32.5 L38.2 39.2 Q36.5 40.2 36.5 38.3 Z"
        fill="#fff"
      />
      <path d="M4.5 46.5 C17 41 29 33.5 37.5 15 C34.5 31.5 23 41.5 4.5 46.5 Z" fill="#fff" opacity="0.95" />
    </svg>
  );
};

/** Logo lengkap: mark + tulisan "AniWan" dan lencana "TV". */
const BrandLogo = ({ className, size = "md" }: { className?: string; size?: "sm" | "md" }) => (
  <span role="img" className={cn("inline-flex items-center gap-2 select-none", className)} aria-label="AniWanTV">
    <BrandMark
      className={cn(
        "shrink-0 drop-shadow-[0_2px_8px_rgba(229,9,20,0.45)]",
        size === "sm" ? "h-7 w-7" : "h-8 w-8 md:h-9 md:w-9"
      )}
    />
    <span aria-hidden="true" className="flex items-center gap-1 leading-none">
      <span className={cn("font-extrabold tracking-tight", size === "sm" ? "text-lg" : "text-xl md:text-2xl")}>
        <span className="bg-gradient-to-r from-red-500 to-red-600 bg-clip-text text-transparent">Ani</span>
        <span className="text-foreground">Wan</span>
      </span>
      <span
        className={cn(
          "rounded-md bg-gradient-to-br from-red-500 to-red-700 font-black text-white shadow-sm shadow-red-900/40",
          size === "sm" ? "px-1 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[11px] md:text-xs"
        )}
      >
        TV
      </span>
    </span>
  </span>
);

export default BrandLogo;
