import type { CSSProperties } from "react";
import type { PublicItem } from "@/api/cosmetics";

/** Gradasi siklik (warna pertama diulang di akhir) supaya animasi geser mulus. */
export const cyclicGradient = (colors: string[], angle = 90) =>
  `linear-gradient(${angle}deg, ${[...colors, colors[0]].join(", ")})`;

/** Gaya bubble chat; null bila item tidak punya warna. */
export function bubbleStyle(item?: PublicItem): { style: CSSProperties; className: string } | null {
  const s = item?.style;
  if (!s?.colors?.length) return null;
  const glow = s.glow ?? s.colors[0];
  return {
    style: {
      backgroundColor: s.colors[0],
      backgroundImage: s.colors.length > 1 ? `linear-gradient(135deg, ${s.colors.join(", ")})` : undefined,
      color: s.textColor ?? "#ffffff",
      borderColor: `${glow}aa`,
      boxShadow: `0 0 12px ${glow}55`,
      ["--cos-glow" as string]: `${glow}99`,
    },
    className: s.animated ? "cos-pulse cos-motion" : "",
  };
}

const LEVEL_TIERS: [number, string][] = [
  [50, "bg-gradient-to-r from-fuchsia-500 to-amber-400 text-white"],
  [40, "bg-violet-600 text-white"],
  [30, "bg-emerald-600 text-white"],
  [20, "bg-sky-600 text-white"],
  [10, "bg-indigo-600 text-white"],
  [1, "bg-slate-600 text-white"],
];
export const levelTierClass = (level: number) => LEVEL_TIERS.find(([min]) => level >= min)![1];

export const RARITY_CLASS: Record<string, string> = {
  biasa: "text-slate-300 border-slate-500/40",
  langka: "text-sky-300 border-sky-500/50",
  epik: "text-fuchsia-300 border-fuchsia-500/50",
  legendaris: "text-amber-300 border-amber-400/60",
};

/** Sampul gambar/video menggantikan foto sampul; sampul efek (salju, sakura, …) menjadi lapisan di atasnya. */
export const coverReplacesPhoto = (item?: PublicItem) => Boolean(item?.style.videoUrl || item?.style.imageUrl);
