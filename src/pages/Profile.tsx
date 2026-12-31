import { useRef, useState, type ChangeEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CalendarCheck, ChevronRight, Crown, Flame, ImagePlus, Loader2, LogOut, Medal, Pencil, Sparkles, Target, Ticket } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { fetchPublicLists, setListsHidden, type PublicLists } from "@/api/community";
import { CheckInDialog } from "@/components/CheckInDialog";
import { MissionsDialog } from "@/components/MissionsDialog";
import { BlockedUsersDialog } from "@/components/profile/BlockedUsersDialog";
import { ContinueCard } from "@/components/ContinueRow";
import { useAuth } from "@/contexts/AuthContext";
import { useIsPremium, useTicketStatus } from "@/hooks/useTickets";
import { useCheckInStatus } from "@/hooks/useRewards";
import { useMyProgress, usePublicCosmetics } from "@/hooks/useCosmetics";
import { LevelBadge, ProfileCover } from "@/components/cosmetics/Cosmetics";
import { getContinueList } from "@/services/continueList";
import { PhotoError, uploadProfileImage, type PhotoKind } from "@/services/profilePhoto";
import { ApiError } from "@/api/client";

/** Sama dengan validasi backend (PATCH /auth/profile). */
const USERNAME_MIN = 2;
const USERNAME_MAX = 30;
const normalizeUsername = (value: string) => value.replace(/\s+/g, " ").trim();

/** Kunci yang sama dengan pilihan bahasa di menu pemutar (VideoPlayer). */
const SUBTITLE_PREF_KEY = "aniwan.subtitleLang";
const SUBTITLE_OPTIONS = [
  { value: "Indonesia", label: "Indonesia" },
  { value: "English", label: "English" },
  { value: "off", label: "Mati" },
];

const readSubtitlePref = () => {
  try {
    return localStorage.getItem(SUBTITLE_PREF_KEY) || "Indonesia";
  } catch {
    return "Indonesia";
  }
};

const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof PhotoError) return error.message;
  if (error instanceof ApiError) {
    const body = error.body as { error?: string } | null;
    // 400 validasi, 413 terlalu besar, 429 terlalu sering: pesan dari server sudah jelas.
    if ([400, 413, 429].includes(error.status) && body?.error) return body.error;
    if (error.status === 401) return "Sesi login berakhir. Silakan masuk ulang.";
  }
  return fallback;
};

const Profile = () => {
  const { user, profile, loading, signOut, saveProfile, applyProfileChanges } = useAuth();
  // Sampul kosmetik yang dipakai, supaya profil sendiri sama dengan yang dilihat orang lain.
  const ownCosmetics = usePublicCosmetics(user ? [user.uid] : []);
  const { data: tickets } = useTicketStatus();
  const isPremium = useIsPremium(tickets);
  const { data: checkIn } = useCheckInStatus();
  const history = useQuery({
    queryKey: ["continueList", user?.uid ?? "guest"],
    queryFn: () => getContinueList(20),
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const [editOpen, setEditOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [uploading, setUploading] = useState<PhotoKind | null>(null);
  const [subtitleLang, setSubtitleLang] = useState(readSubtitlePref);
  const queryClient = useQueryClient();
  // Daftar tontonan di profil publik: bisa disembunyikan pemiliknya.
  const publicLists = useQuery({
    queryKey: ["publicLists", user?.uid ?? ""],
    queryFn: () => fetchPublicLists(user!.uid),
    enabled: Boolean(user),
    staleTime: 60_000,
  });
  const [savingLists, setSavingLists] = useState(false);
  const toggleListsVisible = async (visible: boolean) => {
    if (!user) return;
    setSavingLists(true);
    try {
      await setListsHidden(!visible);
      queryClient.setQueryData<PublicLists | undefined>(["publicLists", user.uid], (old) => (old ? { ...old, hidden: !visible } : old));
      void queryClient.invalidateQueries({ queryKey: ["publicLists", user.uid] });
      toast.success(visible ? "Daftar tontonan tampil di profilmu" : "Daftar tontonan disembunyikan");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan pengaturan");
    } finally {
      setSavingLists(false);
    }
  };
  const photoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  if (loading) {
    return (
      <Shell>
        <Skeleton className="h-40 md:h-56 w-full rounded-xl" />
        <Skeleton className="h-8 w-48 mt-6" />
      </Shell>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: "/profile" }} />;

  const name = profile?.username || user.displayName || user.email || "Akun";
  const photo = profile?.photoUrl || user.photoURL;
  const cover = profile?.coverUrl || null;
  const topBadge = checkIn?.badges?.[checkIn.badges.length - 1];

  const handleFile = async (kind: PhotoKind, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(kind);
    try {
      // Backend menyimpan file & memperbarui profil sekaligus; URL memuat ?v= baru.
      const url = await uploadProfileImage(file, kind);
      applyProfileChanges(kind === "photo" ? { photoUrl: url } : { coverUrl: url });
      toast.success(kind === "photo" ? "Foto profil diperbarui" : "Foto sampul diperbarui");
    } catch (error) {
      toast.error(errorMessage(error, "Gagal mengunggah foto. Coba lagi."));
    } finally {
      setUploading(null);
    }
  };

  const changeSubtitle = (value: string) => {
    setSubtitleLang(value);
    try {
      localStorage.setItem(SUBTITLE_PREF_KEY, value);
      toast.success("Bahasa subtitle disimpan");
    } catch {
      toast.error("Browser tidak mengizinkan menyimpan pengaturan.");
    }
  };

  return (
    <Shell>
      {/* ─── Sampul, foto, nama ─────────────────────────────────────────── */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="relative h-36 md:h-56 bg-gradient-to-br from-primary/40 via-primary/10 to-background">
          <ProfileCover item={user ? ownCosmetics[user.uid]?.equipped.cover : undefined} photoUrl={cover} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <Button
            size="sm"
            variant="secondary"
            className="absolute right-3 top-3 gap-2 bg-black/60 text-white hover:bg-black/80"
            onClick={() => coverInput.current?.click()}
            disabled={uploading !== null}
          >
            {uploading === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            <span className="hidden sm:inline">Ganti sampul</span>
          </Button>
        </div>

        <div className="px-4 pb-5 md:px-6 flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 md:-mt-14 relative">
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={uploading !== null}
            className="group relative h-24 w-24 md:h-28 md:w-28 shrink-0 overflow-hidden rounded-full border-4 border-card bg-muted"
            aria-label="Ganti foto profil"
          >
            {photo ? (
              <img src={photo} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-3xl font-bold text-muted-foreground">
                {name.charAt(0).toUpperCase()}
              </span>
            )}
            <span
              className={`absolute inset-0 flex items-center justify-center bg-black/50 text-white transition-opacity ${
                uploading === "photo" ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
              }`}
            >
              {uploading === "photo" ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl md:text-3xl font-bold">{name}</h1>
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setEditOpen(true)} aria-label="Ganti username">
                <Pencil className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {user.email && <span className="truncate">{user.email}</span>}
              {isPremium && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-500">
                  <Crown className="h-3 w-3" /> Premium
                </span>
              )}
            </div>
          </div>
        </div>
        <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile("photo", e)} />
        <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile("cover", e)} />
      </section>

      <LevelLink />

      {/* ─── Status akun ───────────────────────────────────────────────── */}
      <section className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={isPremium ? <Crown className="h-5 w-5 text-amber-500" /> : <Ticket className="h-5 w-5 text-primary" />}
          label={isPremium ? "Status" : "Tiket"}
          value={isPremium ? "Premium" : tickets ? String(tickets.tickets) : "–"}
        />
        <StatCard
          icon={<Flame className="h-5 w-5 text-orange-500" />}
          label="Streak check-in"
          value={checkIn ? `${checkIn.currentStreak} hari` : "–"}
        />
        <StatCard
          icon={<Medal className="h-5 w-5 text-amber-400" />}
          label="Badge"
          value={topBadge?.badge ?? "Belum ada"}
          className="col-span-2 lg:col-span-1"
        />
        <div className="col-span-2 lg:col-span-1 grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-full min-h-[3.5rem] flex-col gap-1" onClick={() => setCheckInOpen(true)}>
            <CalendarCheck className="h-5 w-5" />
            <span className="text-xs">{checkIn && !checkIn.canCheckIn ? "Sudah check-in" : "Check-in"}</span>
          </Button>
          <Button variant="outline" className="h-full min-h-[3.5rem] flex-col gap-1" onClick={() => setMissionsOpen(true)}>
            <Target className="h-5 w-5" />
            <span className="text-xs">Misi</span>
          </Button>
        </div>
      </section>

      {/* ─── Riwayat ───────────────────────────────────────────────────── */}
      <section className="mt-10" aria-labelledby="history-heading">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="history-heading" className="text-xl md:text-2xl font-bold">Riwayat</h2>
          <span className="text-xs text-muted-foreground">Tersinkron dengan aplikasi</span>
        </div>
        {history.isLoading ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full rounded-lg" />
            ))}
          </div>
        ) : history.isError ? (
          <p className="text-sm text-muted-foreground">Riwayat belum bisa dimuat. Coba muat ulang halaman.</p>
        ) : history.data?.length ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {history.data.map((item) => (
              <ContinueCard key={item.key} item={item} className="w-full" />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada riwayat. <Link to="/" className="text-primary hover:underline">Cari tontonan</Link>
          </p>
        )}
      </section>

      {/* ─── Preferensi ────────────────────────────────────────────────── */}
      <section className="mt-10" aria-labelledby="prefs-heading">
        <h2 id="prefs-heading" className="mb-4 text-xl md:text-2xl font-bold">Preferensi</h2>
        <div className="rounded-xl border border-border bg-card divide-y divide-border">
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">Bahasa subtitle</p>
              <p className="text-xs text-muted-foreground">Dipakai otomatis saat mulai menonton. Ukuran & warna diatur dari menu pemutar.</p>
            </div>
            <Select value={subtitleLang} onValueChange={changeSubtitle}>
              <SelectTrigger className="w-36" aria-label="Bahasa subtitle">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUBTITLE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">Tampilkan daftar tontonan</p>
              <p className="text-xs text-muted-foreground">
                Sedang Ditonton, Sedang Dibaca, dan Selesai terlihat oleh orang lain di profilmu.
              </p>
            </div>
            <Switch
              checked={!(publicLists.data?.hidden ?? false)}
              disabled={savingLists || publicLists.isLoading}
              onCheckedChange={toggleListsVisible}
              aria-label="Tampilkan daftar tontonan di profil"
            />
          </div>
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">Akun yang diblokir</p>
              <p className="text-xs text-muted-foreground">Komentar, ulasan, dan pesan mereka tidak tampil untukmu.</p>
            </div>
            <Button variant="outline" onClick={() => setBlockedOpen(true)}>
              Lihat
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">Keluar</p>
              <p className="text-xs text-muted-foreground">Keluar dari akun di browser ini.</p>
            </div>
            <Button
              variant="outline"
              className="gap-2"
              onClick={async () => {
                await signOut();
                toast.success("Berhasil keluar");
              }}
            >
              <LogOut className="h-4 w-4" /> Keluar
            </Button>
          </div>
        </div>
      </section>

      <EditUsernameDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        current={name}
        onSave={async (username) => {
          await saveProfile({ username });
          toast.success("Username diperbarui");
        }}
      />
      <CheckInDialog open={checkInOpen} onOpenChange={setCheckInOpen} />
      <BlockedUsersDialog open={blockedOpen} onOpenChange={setBlockedOpen} />
      <MissionsDialog open={missionsOpen} onOpenChange={setMissionsOpen} />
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

/** Ringkasan level → halaman Level & Koleksi. */
const LevelLink = () => {
  const { data } = useMyProgress();
  const span = data ? data.nextLevelXp - data.levelXp : 0;
  const pct = data && span > 0 ? Math.min(100, ((data.xp - data.levelXp) / span) * 100) : 0;
  const ready = data?.week.challenges.filter((c) => !c.claimed && c.progress >= c.target).length ?? 0;
  return (
    <Link
      to="/koleksi"
      className="mt-6 flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/60"
    >
      <Sparkles className="h-6 w-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Level & Koleksi</span>
          {data && <LevelBadge level={data.level} className="px-1.5 text-xs" />}
          {ready > 0 && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-500">{ready} hadiah siap diklaim</span>
          )}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-to-r from-primary to-orange-400" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {data ? `${data.xp - data.levelXp}/${span} XP ke Lv.${data.level + 1} · tantangan mingguan & item kosmetik` : "Tantangan mingguan & item kosmetik"}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
};

const StatCard = ({
  icon,
  label,
  value,
  className = "",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  className?: string;
}) => (
  <div className={`rounded-xl border border-border bg-card p-4 ${className}`}>
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      {icon}
      {label}
    </div>
    <p className="mt-2 truncate text-lg font-semibold">{value}</p>
  </div>
);

const EditUsernameDialog = ({
  open,
  onOpenChange,
  current,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: string;
  onSave: (username: string) => Promise<void>;
}) => {
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);
  const normalized = normalizeUsername(value);
  const length = [...normalized].length;
  const invalid = length < USERNAME_MIN || length > USERNAME_MAX;

  const submit = async () => {
    if (invalid || saving) return;
    if (normalized === current) return onOpenChange(false);
    setSaving(true);
    try {
      await onSave(normalized);
      onOpenChange(false);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal mengganti username. Coba lagi."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setValue(current);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ganti username</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-2"
        >
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={USERNAME_MAX + 10}
            autoFocus
            aria-label="Username baru"
            aria-invalid={invalid}
          />
          <p className={`text-xs ${invalid && value ? "text-destructive" : "text-muted-foreground"}`}>
            {USERNAME_MIN}–{USERNAME_MAX} karakter. Tampil di chat dan di aplikasi.
          </p>
          <DialogFooter className="pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={invalid || saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default Profile;
