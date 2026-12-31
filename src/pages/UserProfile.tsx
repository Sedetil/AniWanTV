import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarDays, Crown, Ellipsis, Heart, Pencil, Play, UserX } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { usePublicCosmetics } from "@/hooks/useCosmetics";
import WatchLists from "@/components/profile/WatchLists";
import { UserActionsDialog, type ActionSubject } from "@/components/community/UserActionsDialog";
import { AvatarFrame, LevelBadge, ProfileCover, StyledName, TitleBadge } from "@/components/cosmetics/Cosmetics";
import {
  fetchPublicFavorites,
  fetchPublicProfile,
  fetchPublicProfileStats,
  type PublicFavorite,
} from "@/services/publicProfile";
import CoverImage from "@/components/CoverImage";
import { useCover } from "@/hooks/useCover";

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" });

const roleClass = (role: string) => {
  switch (role.toLowerCase()) {
    case "admin":
      return "bg-primary text-primary-foreground";
    case "moderator":
      return "bg-purple-600 text-white";
    case "vip":
      return "bg-yellow-400 text-black";
    default:
      return "bg-slate-600 text-white";
  }
};

/** Profil publik pengguna lain (seperti AccountInspectorScreen di aplikasi). */
const UserProfile = () => {
  const { uid = "" } = useParams();
  const location = useLocation();
  const { user, loading } = useAuth();
  const enabled = Boolean(user && uid);
  const [acting, setActing] = useState<ActionSubject | null>(null);

  const profile = useQuery({
    queryKey: ["publicProfile", uid],
    queryFn: () => fetchPublicProfile(uid),
    enabled,
    staleTime: 60_000,
  });
  const stats = useQuery({
    queryKey: ["publicProfileStats", uid],
    queryFn: () => fetchPublicProfileStats(uid),
    enabled: enabled && Boolean(profile.data),
    staleTime: 60_000,
  });
  const favorites = useQuery({
    queryKey: ["publicFavorites", uid],
    queryFn: () => fetchPublicFavorites(uid),
    enabled: enabled && Boolean(profile.data),
    staleTime: 60_000,
  });
  const cosmeticsMap = usePublicCosmetics(uid ? [uid] : []);
  const cosmetics = cosmeticsMap[uid];
  const equipped = cosmetics?.equipped ?? {};

  // Rules Firestore: data users/{uid} hanya untuk yang login (sama dengan aplikasi).
  if (!loading && !user) {
    return (
      <Shell>
        <Empty
          title="Masuk untuk melihat profil"
          text="Profil pengguna lain hanya bisa dilihat setelah login."
          action={
            <Link to="/login" state={{ from: location.pathname }}>
              <Button>Masuk</Button>
            </Link>
          }
        />
      </Shell>
    );
  }

  if (loading || profile.isLoading) {
    return (
      <Shell>
        <Skeleton className="h-36 md:h-56 w-full rounded-xl" />
        <Skeleton className="h-8 w-48 mt-6" />
        <Skeleton className="h-20 w-full mt-6 rounded-xl" />
      </Shell>
    );
  }

  if (profile.isError) {
    return (
      <Shell>
        <Empty title="Profil belum bisa dimuat" text="Periksa koneksi lalu coba lagi." action={<Button onClick={() => profile.refetch()}>Coba lagi</Button>} />
      </Shell>
    );
  }

  const p = profile.data;
  if (!p) {
    return (
      <Shell>
        <Empty title="Pengguna tidak ditemukan" text="Akun ini mungkin sudah dihapus." />
      </Shell>
    );
  }

  const isMe = user?.uid === p.uid;
  const linkedName = (location.state as { name?: unknown } | null)?.name;
  const username = p.username || (typeof linkedName === "string" && linkedName) || (isMe && user?.displayName) || "User";
  const premiumText = p.isPremium
    ? p.premiumUntil
      ? `Premium sampai ${dateFormat.format(p.premiumUntil)}`
      : "Premium Member"
    : null;

  return (
    <Shell>
      <UserActionsDialog subject={acting} onClose={() => setActing(null)} />
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="relative h-36 md:h-56 bg-gradient-to-br from-primary/40 via-primary/10 to-background">
          <ProfileCover item={equipped.cover} photoUrl={p.coverUrl} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          {!isMe && (
            <Button
              size="icon"
              variant="secondary"
              className="absolute right-3 top-3 bg-black/60 text-white hover:bg-black/80"
              title="Laporkan atau blokir"
              aria-label={`Laporkan atau blokir ${username}`}
              onClick={() => setActing({ uid: p.uid, name: username, target: { kind: "profile", place: p.uid } })}
            >
              <Ellipsis className="h-5 w-5" />
            </Button>
          )}
        </div>
        <div className="px-4 pb-5 md:px-6 flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 md:-mt-14 relative">
          <AvatarFrame item={equipped.frame} thickness={3} className="self-start">
            <ProfilePhoto name={username} photo={p.photoUrl} />
          </AvatarFrame>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl md:text-3xl font-bold">
                <StyledName item={equipped.name_color}>{username}</StyledName>
              </h1>
              <LevelBadge level={cosmetics?.level} className="px-1.5 text-xs" />
              <TitleBadge item={equipped.title} />
              {p.role && p.role !== "user" && (
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${roleClass(p.role)}`}>{p.role}</span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {premiumText && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-500">
                  <Crown className="h-3 w-3" /> {premiumText}
                </span>
              )}
              {p.joinedAt && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-4 w-4" /> Bergabung {dateFormat.format(p.joinedAt)}
                </span>
              )}
            </div>
          </div>
          {isMe && (
            <Link to="/profile" className="sm:self-end">
              <Button variant="outline" size="sm" className="gap-2">
                <Pencil className="h-4 w-4" /> Edit profil
              </Button>
            </Link>
          )}
        </div>
      </section>

      <section className="mt-6 grid grid-cols-3 gap-3" aria-label="Statistik">
        <Stat icon={<Play className="h-5 w-5 text-primary" />} label="Menonton" value={stats.data?.watching} loading={stats.isLoading} />
        <Stat icon={<BookOpen className="h-5 w-5 text-sky-400" />} label="Membaca" value={stats.data?.reading} loading={stats.isLoading} />
        <Stat icon={<Heart className="h-5 w-5 text-rose-500" />} label="Favorit" value={stats.data?.favorites} loading={stats.isLoading} />
      </section>

      <WatchLists uid={uid} isMe={isMe} />

      <section className="mt-10" aria-labelledby="fav-heading">
        <h2 id="fav-heading" className="mb-4 text-xl md:text-2xl font-bold">Koleksi Favorit</h2>
        {favorites.isLoading ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full rounded-lg" />
            ))}
          </div>
        ) : favorites.data?.length ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {favorites.data.map((f) => (
              <FavoriteCard key={f.key} item={f} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {favorites.isError ? "Favorit belum bisa dimuat." : "Belum ada koleksi favorit."}
          </p>
        )}
      </section>
    </Shell>
  );
};

const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen flex flex-col">
    <Header />
    <main className="flex-1 pt-16 md:pt-20 lg:pt-24 pb-safe-area md:pb-0">
      <div className="container mx-auto px-4 py-6 max-w-5xl">{children}</div>
    </main>
    <Footer />
  </div>
);

const Empty = ({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) => (
  <div className="flex flex-col items-center justify-center py-24 text-center">
    <UserX className="h-12 w-12 text-muted-foreground" />
    <h1 className="mt-4 text-xl font-bold">{title}</h1>
    <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

const ProfilePhoto = ({ name, photo }: { name: string; photo: string | null }) => {
  const [broken, setBroken] = useState(false);
  return (
    <div className="h-24 w-24 md:h-28 md:w-28 shrink-0 overflow-hidden rounded-full border-4 border-card bg-muted">
      {photo && !broken ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-3xl font-bold text-muted-foreground">
          {name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
};

const Stat = ({ icon, label, value, loading }: { icon: React.ReactNode; label: string; value?: number; loading: boolean }) => (
  <div className="rounded-xl border border-border bg-card p-4 text-center">
    <div className="flex justify-center">{icon}</div>
    {loading ? <Skeleton className="mx-auto mt-2 h-6 w-10" /> : <p className="mt-2 text-xl font-bold">{value ?? "–"}</p>}
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

const FavoriteCard = ({ item }: { item: PublicFavorite }) => {
  const cover = useCover(item.type, item.id, item.title, item.image);
  const href = item.type === "anime" ? `/anime/${encodeURIComponent(cover.id)}` : item.href;
  return (
    <Link to={href} className="group" aria-label={item.title}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        {cover.src ? (
          <CoverImage
            src={cover.src}
            alt=""
            onError={cover.onError}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            {item.type === "anime" ? <Play className="h-6 w-6" /> : <BookOpen className="h-6 w-6" />}
          </div>
        )}
        <span className="absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
          {item.type === "anime" ? "Anime" : "Komik"}
        </span>
        {item.status && (
          <span
            className={`absolute bottom-2 left-2 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white ${
              item.status === "Tamat" ? "bg-slate-600/90" : "bg-emerald-600/90"
            }`}
          >
            {item.status}
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-medium group-hover:text-primary">{item.title}</p>
    </Link>
  );
};

export default UserProfile;
