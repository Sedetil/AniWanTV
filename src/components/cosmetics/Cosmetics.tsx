// ─── Tampilan kosmetik (warna nama, bingkai, gelar, level, sampul) ────────────
// Semua digambar dari `style` item (data dari backend), jadi item baru di server
// langsung tampil tanpa rilis ulang.

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { CosmeticEffect, PublicItem } from "@/api/cosmetics";
import { coverReplacesPhoto, cyclicGradient, levelTierClass } from "./style";

export const StyledName = ({ item, children, className }: { item?: PublicItem; children: ReactNode; className?: string }) => {
  const s = item?.style;
  if (!s?.colors?.length) return <span className={className}>{children}</span>;
  const multi = s.colors.length > 1;
  return (
    <span
      className={cn(className, multi && "bg-clip-text text-transparent", multi && s.animated && "cos-shift cos-motion")}
      style={{
        ...(multi ? { backgroundImage: cyclicGradient(s.colors), backgroundSize: "200% 100%", WebkitBackgroundClip: "text" } : { color: s.colors[0] }),
        ...(s.glow ? { filter: `drop-shadow(0 0 3px ${s.glow}aa)` } : {}),
      }}
    >
      {children}
    </span>
  );
};

/** Bingkai di sekeliling avatar (anak harus berbentuk bulat). */
export const AvatarFrame = ({
  item,
  children,
  className,
  thickness = 2,
}: {
  item?: PublicItem;
  children: ReactNode;
  className?: string;
  thickness?: number;
}) => {
  const s = item?.style;
  if (!s || (!s.colors?.length && !s.imageUrl)) return <span className={cn("relative inline-flex shrink-0 rounded-full", className)}>{children}</span>;
  const colors = s.colors ?? [];
  return (
    <span
      className={cn("relative inline-flex shrink-0 rounded-full", className)}
      style={{
        padding: s.imageUrl ? 0 : thickness,
        background: !s.imageUrl && colors.length ? (colors.length > 1 ? `linear-gradient(135deg, ${colors.join(", ")})` : colors[0]) : undefined,
        boxShadow: s.glow ? `0 0 10px ${s.glow}99` : undefined,
      }}
      title={item?.name}
    >
      {s.animated && !s.imageUrl && colors.length > 1 && (
        <span
          aria-hidden
          className="cos-spin cos-motion absolute inset-0 rounded-full"
          style={{ background: `conic-gradient(${[...colors, colors[0]].join(", ")})` }}
        />
      )}
      <span className="relative flex rounded-full bg-background">{children}</span>
      {s.imageUrl && (
        <img src={s.imageUrl} alt="" aria-hidden className="pointer-events-none absolute -inset-[14%] h-[128%] w-[128%] max-w-none" />
      )}
    </span>
  );
};

export const LevelBadge = ({ level, className }: { level?: number; className?: string }) =>
  level ? (
    <span className={cn("rounded px-1 py-px text-[9px] font-bold leading-tight tabular-nums", levelTierClass(level), className)} title={`Level ${level}`}>
      Lv.{level}
    </span>
  ) : null;

export const TitleBadge = ({ item, className }: { item?: PublicItem; className?: string }) => {
  const s = item?.style;
  if (!s?.text) return null;
  const colors = s.colors?.length ? s.colors : ["#64748b"];
  return (
    <span
      className={cn("rounded-full px-2 py-px text-[10px] font-semibold text-white", className)}
      style={{ background: colors.length > 1 ? `linear-gradient(90deg, ${colors.join(", ")})` : colors[0] }}
    >
      {s.text}
    </span>
  );
};

/**
 * Sampul profil: foto sampul pengguna (`photoUrl`) + kosmetik yang dipakai.
 * - tanpa kosmetik → foto saja
 * - kosmetik efek → foto + efek bergerak di atasnya (latar gradasi bila belum ada foto)
 * - kosmetik gambar/video → menggantikan foto
 */
export const ProfileCover = ({ item, photoUrl }: { item?: PublicItem; photoUrl?: string | null }) => {
  const showPhoto = Boolean(photoUrl) && !coverReplacesPhoto(item);
  return (
    <>
      {item && (!showPhoto || coverReplacesPhoto(item)) && <CoverEffect item={item} />}
      {showPhoto && <img src={photoUrl!} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {item && showPhoto && <CoverEffect item={item} overlay />}
    </>
  );
};

/** Sampul animasi: video/gambar dari URL, atau efek bawaan (aurora, salju, sakura, bintang). */
export const CoverEffect = ({ item, className, overlay = false }: { item?: PublicItem; className?: string; overlay?: boolean }) => {
  const s = item?.style;
  if (!s) return null;
  const colors = s.colors?.length ? s.colors : ["#0f172a", "#1e293b"];
  // overlay: di atas foto sampul pengguna. Foto diberi warna tema item (tint) agar
  // nuansa kosmetiknya terasa, lalu efeknya dibuat lebih besar/terang dari biasanya.
  if (overlay) {
    if (s.videoUrl || s.imageUrl || !s.effect) return null;
    return (
      <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
        <div className="absolute inset-0 opacity-45" style={{ background: `linear-gradient(160deg, ${colors.join(", ")})` }} />
        {s.effect === "aurora" ? (
          colors.map((c, i) => (
            <span
              key={i}
              className="cos-aurora cos-motion absolute h-[140%] w-[60%] rounded-full opacity-45 blur-2xl mix-blend-screen"
              style={{ background: c, left: `${i * 30 - 10}%`, top: "-20%", animationDelay: `${i * -3}s`, animationDuration: `${10 + i * 3}s` }}
            />
          ))
        ) : (
          <ParticleCanvas effect={s.effect} boost />
        )}
      </div>
    );
  }
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      style={{ background: `linear-gradient(160deg, ${colors.join(", ")})` }}>
      {s.videoUrl ? (
        <video src={s.videoUrl} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />
      ) : s.imageUrl ? (
        <img src={s.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : s.effect === "aurora" ? (
        <>
          {colors.map((c, i) => (
            <span
              key={i}
              className="cos-aurora cos-motion absolute h-[140%] w-[60%] rounded-full opacity-60 blur-3xl"
              style={{ background: c, left: `${i * 30 - 10}%`, top: "-20%", animationDelay: `${i * -3}s`, animationDuration: `${10 + i * 3}s` }}
            />
          ))}
        </>
      ) : s.effect ? (
        <ParticleCanvas effect={s.effect} />
      ) : null}
    </div>
  );
};

interface Particle { x: number; y: number; r: number; vx: number; vy: number; a: number; spin: number; phase: number }

/** boost: butir lebih besar, lebih banyak, dan bercahaya (dipakai di atas foto sampul). */
const ParticleCanvas = ({ effect, boost = false }: { effect: Exclude<CosmeticEffect, "aurora">; boost?: boolean }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, particles: Particle[] = [];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const spawn = (top = false): Particle => ({
      x: rand(0, w), y: top ? rand(-20, 0) : rand(0, h),
      r: (effect === "stars" ? rand(0.5, 1.8) : effect === "sakura" ? rand(3, 6) : rand(1, 3)) * (boost ? 1.6 : 1),
      vx: effect === "stars" ? 0 : rand(-0.3, 0.3), vy: effect === "stars" ? 0 : effect === "sakura" ? rand(0.4, 1) : rand(0.3, 0.9),
      a: rand(0, Math.PI * 2), spin: rand(-0.03, 0.03), phase: rand(0, Math.PI * 2),
    });
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(((w * h) / (effect === "stars" ? 1800 : 5000)) * (boost ? 1.4 : 1));
      particles = Array.from({ length: Math.min(count, 160) }, () => spawn());
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      // Bayangan tipis agar butir putih tetap terlihat di atas foto sampul yang terang.
      // boost: cahaya putih (bintang/salju) atau merah muda (sakura) supaya menonjol.
      ctx.shadowColor = boost ? (effect === "sakura" ? "rgba(236,72,153,0.9)" : "rgba(255,255,255,0.9)") : "rgba(0,0,0,0.55)";
      ctx.shadowBlur = boost ? 6 : 3;
      for (const p of particles) {
        if (effect === "stars") {
          ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / 900 + p.phase));
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          continue;
        }
        p.x += p.vx + Math.sin(t / 1500 + p.phase) * 0.3; p.y += p.vy; p.a += p.spin;
        if (p.y > h + 10) Object.assign(p, spawn(true));
        if (effect === "snow") {
          ctx.globalAlpha = 0.85; ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.globalAlpha = 0.9; ctx.fillStyle = "#f9a8d4";
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
          ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    };
    const loop = (t: number) => {
      if (!document.hidden) draw(t);
      raf = requestAnimationFrame(loop);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (reduce) draw(0);
    else raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [effect, boost]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
};
