// ─── Koleksi: level, tantangan mingguan, dan item kosmetik ────────────────────

import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Crown, Gift, Lock, Sparkles, Swords, Ticket, Trophy } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useCosmeticsCatalog, useMyProgress } from "@/hooks/useCosmetics";
import { invalidatePublicCosmetics } from "@/lib/publicCosmeticsStore";
import {
  RARITY_LABELS,
  SLOT_LABELS,
  buyCosmetic,
  claimChallenge,
  equipCosmetic,
  type CatalogItem,
  type CosmeticSlot,
  type MyProgress,
  type WeeklyChallenge,
} from "@/api/cosmetics";
import { ApiError } from "@/api/client";
import { AvatarFrame, LevelBadge, ProfileCover, StyledName, TitleBadge } from "@/components/cosmetics/Cosmetics";
import { RARITY_CLASS, bubbleStyle, coverReplacesPhoto } from "@/components/cosmetics/style";
import { cn } from "@/lib/utils";

const SLOTS: CosmeticSlot[] = ["name_color", "frame", "bubble", "cover", "title"];
const numberFormat = new Intl.NumberFormat("id-ID");
const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Gagal terhubung ke server. Coba lagi.";

const timeLeft = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "berakhir";
  const days = Math.floor(ms / 86400000);
  if (days >= 1) return `${days} hari lagi`;
  const hours = Math.max(1, Math.floor(ms / 3600000));
  return `${hours} jam lagi`;
};

const Collection = () => {
  const { user, profile } = useAuth();
  const location = useLocation();
  const progress = useMyProgress();
  const catalog = useCosmeticsCatalog();
  const [tab, setTab] = useState<"challenges" | "items">("challenges");

  if (!user) {
    return (
      <Shell>
        <div className="mx-auto max-w-md py-16 text-center">
          <Sparkles className="mx-auto h-12 w-12 text-primary" />
          <h1 className="mt-4 text-2xl font-bold">Masuk untuk melihat koleksi</h1>
          <p className="mt-2 text-muted-foreground">
            Tonton episode dan baca chapter untuk naik level, selesaikan tantangan mingguan, dan kumpulkan kosmetik.
          </p>
          <Button asChild className="mt-6">
            <Link to="/login" state={{ from: location.pathname }}>Masuk</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  const name = profile?.username || user.displayName || "Kamu";
  const photo = profile?.photoUrl ?? user.photoURL ?? null;
  const coverPhoto = profile?.coverUrl ?? null;

  return (
    <Shell>
      {progress.isLoading ? (
        <Skeleton className="h-44 w-full rounded-xl" />
      ) : progress.isError || !progress.data ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="font-semibold">Gagal memuat level & koleksi</p>
          <Button variant="outline" className="mt-4" onClick={() => progress.refetch()}>Coba lagi</Button>
        </div>
      ) : (
        <LevelCard data={progress.data} catalog={catalog.data} name={name} photo={photo} coverPhoto={coverPhoto} />
      )}

      <div className="mt-6 flex gap-2" role="tablist">
        <TabButton active={tab === "challenges"} onClick={() => setTab("challenges")} icon={<Swords className="h-4 w-4" />}>
          Tantangan
        </TabButton>
        <TabButton active={tab === "items"} onClick={() => setTab("items")} icon={<Sparkles className="h-4 w-4" />}>
          Item
        </TabButton>
      </div>

      <div className="mt-4">
        {tab === "challenges" ? (
          <ChallengeList data={progress.data} catalog={catalog.data} loading={progress.isLoading} />
        ) : (
          <ItemGrid data={progress.data} catalog={catalog.data} loading={progress.isLoading || catalog.isLoading} name={name} photo={photo} coverPhoto={coverPhoto} />
        )}
      </div>
    </Shell>
  );
};

const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen flex flex-col">
    <Header />
    <main className="flex-1 pt-16 md:pt-20 lg:pt-24 pb-safe-area md:pb-0">
      <div className="container mx-auto max-w-5xl px-4 py-6 md:py-8">{children}</div>
    </main>
    <Footer />
  </div>
);

const TabButton = ({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) => (
  <button
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={cn(
      "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
    )}
  >
    {icon}
    {children}
  </button>
);

// ─── Kartu level ─────────────────────────────────────────────────────────────

const LevelCard = ({ data, catalog, name, photo, coverPhoto }: { data: MyProgress; catalog?: CatalogItem[]; name: string; photo: string | null; coverPhoto: string | null }) => {
  const byId = useMemo(() => new Map((catalog ?? []).map((i) => [i.id, i])), [catalog]);
  const eq = (slot: CosmeticSlot) => (data.equipped[slot] ? byId.get(data.equipped[slot]!) : undefined);
  const span = data.nextLevelXp - data.levelXp;
  const pct = span > 0 ? Math.min(100, ((data.xp - data.levelXp) / span) * 100) : 100;
  const nextReward = (catalog ?? [])
    .filter((i) => i.unlock.type === "level" && i.unlock.level > data.level)
    .sort((a, b) => (a.unlock as { level: number }).level - (b.unlock as { level: number }).level)[0];

  return (
    <section className="relative overflow-hidden rounded-xl border border-border bg-card">
      <div className="relative h-24 md:h-28 bg-gradient-to-br from-primary/40 via-primary/10 to-background">
        <ProfileCover item={eq("cover")} photoUrl={coverPhoto} />
      </div>
      <div className="relative -mt-10 flex flex-col gap-4 px-4 pb-5 md:flex-row md:items-end md:px-6">
        <AvatarFrame item={eq("frame")} thickness={3} className="self-start">
          <PreviewAvatar name={name} photo={photo} className="h-20 w-20 border-4 border-card text-2xl" />
        </AvatarFrame>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-bold md:text-2xl">
              <StyledName item={eq("name_color")}>{name}</StyledName>
            </h1>
            <LevelBadge level={data.level} className="text-xs px-1.5" />
            <TitleBadge item={eq("title")} />
          </div>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {numberFormat.format(data.xp)} XP
              </span>
              <span>
                {numberFormat.format(data.nextLevelXp - data.xp)} XP lagi ke Lv.{data.level + 1}
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-orange-400 transition-[width] duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            +{Math.round(data.xpPerEpisode * data.xpMultiplier)} XP per episode baru, +{Math.round(data.xpPerChapter * data.xpMultiplier)} per chapter baru
            {data.premium && <span className="text-amber-500"> (Premium ×{data.xpMultiplier})</span>} · hari ini {data.daily.count}/{data.daily.cap}
            {nextReward && (
              <>
                {" · "}hadiah berikutnya: <span className="font-semibold text-foreground">{nextReward.name}</span> di Lv.{(nextReward.unlock as { level: number }).level}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5 self-start rounded-full bg-muted px-3 py-1.5 text-sm font-semibold md:self-end">
          <Ticket className="h-4 w-4 text-primary" /> {numberFormat.format(data.tickets)} tiket
        </div>
      </div>
    </section>
  );
};

const PreviewAvatar = ({ name, photo, className }: { name: string; photo: string | null; className?: string }) => {
  const [broken, setBroken] = useState(false);
  return photo && !broken ? (
    <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={cn("rounded-full object-cover", className)} />
  ) : (
    <span className={cn("grid place-items-center rounded-full bg-muted font-bold uppercase text-muted-foreground", className)}>{name.charAt(0)}</span>
  );
};

// ─── Tantangan ───────────────────────────────────────────────────────────────

const useInvalidateCosmetics = () => {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["cosmeticsMe"] });
    invalidatePublicCosmetics();
    void qc.invalidateQueries({ queryKey: ["tickets"] });
  };
};

const ChallengeList = ({ data, catalog, loading }: { data?: MyProgress; catalog?: CatalogItem[]; loading: boolean }) => {
  const invalidate = useInvalidateCosmetics();
  const claim = useMutation({
    mutationFn: claimChallenge,
    onSuccess: (r) => {
      const parts = [`+${r.xp} XP`, r.tickets ? `+${r.tickets} tiket` : "", r.item ? `item ${catalog?.find((i) => i.id === r.item)?.name ?? "baru"}` : ""].filter(Boolean);
      toast.success(`Hadiah diklaim: ${parts.join(", ")}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: invalidate,
  });

  if (loading) return <div className="grid gap-3 md:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>;
  if (!data) return null;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.week.challenges.map((c) => (
        <ChallengeCard key={c.id} c={c} itemName={c.reward.item ? catalog?.find((i) => i.id === c.reward.item)?.name : undefined}
          claiming={claim.isPending && claim.variables === c.id} onClaim={() => claim.mutate(c.id)} />
      ))}
    </div>
  );
};

const ChallengeCard = ({ c, itemName, claiming, onClaim }: { c: WeeklyChallenge; itemName?: string; claiming: boolean; onClaim: () => void }) => {
  const done = c.progress >= c.target;
  return (
    <article className={cn("rounded-xl border bg-card p-4", c.seasonal ? "border-amber-500/40" : "border-border")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {c.seasonal ? <Gift className="h-4 w-4 shrink-0 text-amber-500" /> : <Trophy className="h-4 w-4 shrink-0 text-primary" />}
            <h3 className="font-semibold">{c.title}</h3>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{c.description}</p>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">{c.seasonal ? "Musiman · " : ""}{timeLeft(c.endsAt)}</span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full", done ? "bg-emerald-500" : "bg-primary")} style={{ width: `${(c.progress / c.target) * 100}%` }} />
        </div>
        <span className="text-xs font-semibold tabular-nums">{c.progress}/{c.target}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">+{c.reward.xp} XP</span>
          {c.reward.tickets ? <span className="rounded-full bg-muted px-2 py-0.5">+{c.reward.tickets} tiket</span> : null}
          {itemName && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-500">{itemName}</span>}
        </div>
        {c.claimed ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500"><CheckCircle2 className="h-4 w-4" /> Diklaim</span>
        ) : (
          <Button size="sm" variant={done ? "default" : "secondary"} disabled={!done || claiming} onClick={onClaim}>
            {claiming ? "Mengklaim…" : done ? "Klaim" : "Belum selesai"}
          </Button>
        )}
      </div>
    </article>
  );
};

// ─── Item ────────────────────────────────────────────────────────────────────

const ItemGrid = ({ data, catalog, loading, name, photo, coverPhoto }: { data?: MyProgress; catalog?: CatalogItem[]; loading: boolean; name: string; photo: string | null; coverPhoto: string | null }) => {
  const [slot, setSlot] = useState<CosmeticSlot | "all">("all");
  const [buying, setBuying] = useState<CatalogItem | null>(null);
  const invalidate = useInvalidateCosmetics();
  const owned = useMemo(() => new Set(data?.owned ?? []), [data]);

  const equip = useMutation({
    mutationFn: ({ slot, itemId }: { slot: CosmeticSlot; itemId: string | null }) => equipCosmetic(slot, itemId),
    onSuccess: (_r, v) => toast.success(v.itemId ? "Item dipakai" : "Item dilepas"),
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: invalidate,
  });
  const buy = useMutation({
    mutationFn: buyCosmetic,
    onSuccess: (r) => toast.success(`Item dibeli. Sisa tiket: ${r.tickets}`),
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: invalidate,
  });

  if (loading) return <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>;
  if (!data || !catalog) return null;

  // Item musiman yang sudah lewat hanya tampil bila dimiliki.
  const items = catalog
    .filter((i) => (slot === "all" || i.slot === slot) && (i.available || owned.has(i.id)))
    .sort((a, b) => Number(owned.has(b.id)) - Number(owned.has(a.id)) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));

  return (
    <>
      <div className="mb-4 flex gap-2 overflow-x-auto scrollbar-hide">
        {(["all", ...SLOTS] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSlot(s)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
              slot === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {s === "all" ? "Semua" : SLOT_LABELS[s]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => {
          const isOwned = owned.has(item.id);
          const isEquipped = data.equipped[item.slot] === item.id;
          const busy = (equip.isPending && equip.variables?.slot === item.slot) || (buy.isPending && buy.variables === item.id);
          return (
            <article key={item.id} className={cn("flex flex-col overflow-hidden rounded-xl border bg-card", isEquipped ? "border-primary ring-1 ring-primary/50" : "border-border")}>
              <div className="relative grid h-24 place-items-center overflow-hidden bg-muted/40">
                <ItemPreview item={item} name={name} photo={photo} coverPhoto={coverPhoto} />
                {!isOwned && <Lock className="absolute right-2 top-2 h-3.5 w-3.5 text-muted-foreground" aria-label="Terkunci" />}
              </div>
              <div className="flex flex-1 flex-col p-3">
                <div className="flex items-center gap-1.5">
                  <span className={cn("rounded border px-1 text-[9px] font-bold uppercase", RARITY_CLASS[item.rarity])}>{RARITY_LABELS[item.rarity]}</span>
                  <span className="truncate text-[10px] text-muted-foreground">{SLOT_LABELS[item.slot]}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold leading-tight">{item.name}</h3>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{item.description}</p>
                {item.slot === "cover" && (
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {coverReplacesPhoto(item) ? "Menutupi foto sampulmu." : coverPhoto ? "Efek tampil di atas foto sampulmu." : "Efek tampil di atas foto sampul (kalau ada)."}
                  </p>
                )}
                {item.availableUntil && item.available && (
                  <p className="mt-1 text-[10px] font-semibold text-amber-500">Terbatas s/d {dateFormat.format(new Date(item.availableUntil))}</p>
                )}
                <div className="mt-auto pt-3">
                  {isOwned ? (
                    <Button size="sm" variant={isEquipped ? "outline" : "default"} className="w-full" disabled={busy}
                      onClick={() => equip.mutate({ slot: item.slot, itemId: isEquipped ? null : item.id })}>
                      {isEquipped ? "Lepas" : "Pakai"}
                    </Button>
                  ) : (
                    <LockedAction item={item} level={data.level} busy={busy} onBuy={() => setBuying(item)} />
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <AlertDialog open={Boolean(buying)} onOpenChange={(open) => !open && setBuying(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Beli {buying?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {buying?.unlock.type === "shop" &&
                `Harga ${buying.unlock.price} tiket. Tiketmu sekarang ${data.tickets}, sisa ${data.tickets - buying.unlock.price} setelah membeli. Tiket yang sudah dipakai tidak bisa dikembalikan.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (buying) buy.mutate(buying.id);
                setBuying(null);
              }}
            >
              Beli
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const LockedAction = ({ item, level, busy, onBuy }: { item: CatalogItem; level: number; busy: boolean; onBuy: () => void }) => {
  switch (item.unlock.type) {
    case "level":
      return <p className="text-center text-xs font-semibold text-muted-foreground">Terbuka di Lv.{item.unlock.level} <span className="font-normal">(kamu Lv.{level})</span></p>;
    case "premium":
      return <p className="flex items-center justify-center gap-1 text-xs font-semibold text-amber-500"><Crown className="h-3.5 w-3.5" /> Khusus Premium</p>;
    case "challenge":
      return <p className="flex items-center justify-center gap-1 text-xs font-semibold text-muted-foreground"><Trophy className="h-3.5 w-3.5" /> Hadiah tantangan</p>;
    case "shop":
      return (
        <Button size="sm" variant="secondary" className="w-full gap-1" disabled={busy || !item.available} onClick={onBuy}>
          <Ticket className="h-3.5 w-3.5" /> {item.unlock.price} tiket
        </Button>
      );
  }
};

const ItemPreview = ({ item, name, photo, coverPhoto }: { item: CatalogItem; name: string; photo: string | null; coverPhoto: string | null }) => {
  switch (item.slot) {
    case "name_color":
      return <StyledName item={item} className="px-2 text-center text-lg font-bold">{name}</StyledName>;
    case "frame":
      return (
        <AvatarFrame item={item} thickness={3}>
          <PreviewAvatar name={name} photo={photo} className="h-14 w-14 text-lg" />
        </AvatarFrame>
      );
    case "bubble": {
      const b = bubbleStyle(item);
      return <span className={cn("rounded-2xl rounded-bl-md border px-3 py-1.5 text-sm", b?.className)} style={b?.style}>Halo semua! 👋</span>;
    }
    case "cover":
      return <ProfileCover item={item} photoUrl={coverPhoto} />;
    case "title":
      return <TitleBadge item={item} className="text-xs" />;
  }
};

export default Collection;
