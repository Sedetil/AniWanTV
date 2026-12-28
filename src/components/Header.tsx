import { lazy, Suspense, useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { m as motion } from "framer-motion";
import { Bookmark, Calendar, ChevronDown, Gift, Heart, Menu, MessageCircle, Search, Smartphone, Target, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ThemeToggle from "./ThemeToggle";
import SearchBox from "./SearchBox";
import AccountMenu from "./AccountMenu";
import { APP_DOWNLOAD_URL, DONATE_URL } from "@/lib/constants";
import { useAuth } from "@/contexts/AuthContext";
import { useCheckInStatus } from "@/hooks/useRewards";
import { useChatMentions } from "@/hooks/useChatMentions";
import BrandLogo from "@/components/BrandLogo";

const CheckInDialog = lazy(() => import("./CheckInDialog").then((m) => ({ default: m.CheckInDialog })));
const MissionsDialog = lazy(() => import("./MissionsDialog").then((m) => ({ default: m.MissionsDialog })));

interface NavItem {
  to: string;
  label: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

// Menu utama dikelompokkan supaya header tidak memuat 8 link sejajar.
const NAV: (NavItem | NavGroup)[] = [
  { to: "/", label: "Beranda" },
  {
    label: "Anime",
    items: [
      { to: "/latest", label: "Terbaru" },
      { to: "/top", label: "Top Anime" },
      { to: "/movies", label: "Movie" },
      { to: "/genre", label: "Genre" },
      { to: "/schedule", label: "Jadwal Rilis" },
    ],
  },
  {
    label: "Komik",
    items: [
      { to: "/comics", label: "Terbaru" },
      { to: "/comics/popular", label: "Populer" },
      { to: "/comics/genre", label: "Genre" },
    ],
  },
  { to: "/donghua", label: "Donghua" },
];

const isGroup = (entry: NavItem | NavGroup): entry is NavGroup => "items" in entry;

const linkClass = (active: boolean) =>
  cn(
    "text-sm font-medium transition-colors whitespace-nowrap",
    active ? "text-primary" : "text-foreground/80 hover:text-primary"
  );

/** Link menu desktop di dalam pill. Aktif = teks merah + sorotan merah tipis yang
 *  bergeser antar menu, sama seperti bottom navigation di HP. */
const pillLinkClass = (active: boolean) =>
  cn(
    "relative text-sm font-medium transition-colors whitespace-nowrap rounded-full px-2.5 py-1.5 xl:px-3",
    active ? "text-primary" : "text-foreground/70 hover:bg-muted/60 hover:text-foreground"
  );

const ActivePill = () => (
  <motion.span
    layoutId="headerNavActive"
    className="absolute inset-0 -z-10 rounded-full bg-primary/15 ring-1 ring-primary/30"
    transition={{ type: "spring", stiffness: 500, damping: 38 }}
    aria-hidden
  />
);

/** Tombol kotak di menu HP (check-in, misi, donasi, ...). */
const tileClass = (active: boolean) =>
  cn(
    "flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
    active ? "bg-primary/15 text-primary ring-1 ring-primary/30" : "bg-muted/50 text-foreground/80 hover:text-primary"
  );

const IconLink = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Tooltip>
    <TooltipTrigger asChild>{children}</TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);

const PendingDot = () => (
  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-background" aria-hidden />
);

const Header = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth(); // Check if user is logged in
  // Titik merah di ikon check-in bila hari ini belum check-in.
  const { data: checkInStatus } = useCheckInStatus();
  const checkInPending = Boolean(user && checkInStatus?.canCheckIn);
  // Titik merah di ikon chat bila ada yang me-mention kamu.
  const chatMentions = useChatMentions();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Tutup menu HP setiap pindah halaman.
  useEffect(() => setIsOpen(false), [pathname]);

  const handleCheckInClick = () => {
    if (!user) {
      toast.error("Silakan login terlebih dahulu untuk menggunakan fitur check-in");
      return;
    }
    setCheckInOpen(true);
  };

  const handleMissionsClick = () => {
    if (!user) {
      toast.error("Silakan login terlebih dahulu untuk menggunakan fitur misi harian");
      return;
    }
    setMissionsOpen(true);
  };

  // Halaman satu genre (/genre/action) tetap menandai menunya.
  const isActive = (to: string) =>
    pathname === to || ((to.endsWith("/genre") || to === "/donghua") && pathname.startsWith(`${to}/`));
  const groupActive = (group: NavGroup) => group.items.some((item) => isActive(item.to));

  return (
    // Floating pill: melayang dengan jarak dari tepi layar. Tinggi total (jarak atas +
    // pill) tetap 64px / 80px seperti navbar lama, jadi jarak atas halaman tidak berubah.
    // Area di sekitar pill tidak menangkap klik (pointer-events-none).
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-2 md:px-6 md:pt-3">
      <div
        className={cn(
          "pointer-events-auto mx-auto max-w-7xl rounded-full border transition-all duration-300",
          isScrolled || isOpen
            ? "border-border bg-card/95 shadow-lg shadow-black/30 backdrop-blur-md"
            : "border-border bg-card/80 shadow-md shadow-black/20 backdrop-blur-md"
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 pl-4 pr-1.5 sm:gap-4 sm:pl-5 sm:pr-2 md:h-[4.25rem] md:pl-6 md:pr-3">
          <Link to="/" className="flex items-center shrink-0" aria-label="AniWanTV - Beranda">
            <BrandLogo />
          </Link>

          {/* Desktop */}
          <TooltipProvider delayDuration={200}>
            <div className="hidden lg:flex flex-1 items-center justify-between gap-4 min-w-0 xl:gap-6">
              <nav className="isolate flex shrink-0 items-center gap-0.5 xl:gap-1 xl:pl-2">
                {NAV.map((entry) =>
                  isGroup(entry) ? (
                    <DropdownMenu key={entry.label} modal={false}>
                      <DropdownMenuTrigger
                        className={cn(pillLinkClass(groupActive(entry)), "flex items-center gap-1 outline-none")}
                      >
                        {groupActive(entry) && <ActivePill />}
                        {entry.label}
                        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-[160px]">
                        {entry.items.map((item) => (
                          <DropdownMenuItem key={item.to} asChild>
                            <Link to={item.to} className={cn(isActive(item.to) && "text-primary")}>
                              {item.label}
                            </Link>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Link key={entry.to} to={entry.to} className={pillLinkClass(isActive(entry.to))}
                      aria-current={isActive(entry.to) ? "page" : undefined}>
                      {isActive(entry.to) && <ActivePill />}
                      {entry.label}
                    </Link>
                  )
                )}
              </nav>

              {/* Di lebar 1024–1279px kotak cari jadi ikon supaya semua isi muat di dalam pill.
                  Unduh aplikasi & tema ada di menu akun dan footer. */}
              <div className="flex min-w-0 items-center justify-end gap-1">
                <SearchBox className="hidden xl:block w-[260px] 2xl:w-[320px] mr-2" />
                <IconLink label="Cari">
                  <Button variant="ghost" size="icon" asChild className="rounded-full xl:hidden">
                    <Link to="/search" aria-label="Cari"
                      className={cn(isActive("/search") && "text-primary")}>
                      <Search className="h-5 w-5" />
                    </Link>
                  </Button>
                </IconLink>
                <DropdownMenu modal={false}>
                  <IconLink label={checkInPending ? "Hadiah (belum check-in hari ini)" : "Hadiah"}>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="relative rounded-full" aria-label="Hadiah">
                        <Gift className="h-5 w-5" />
                        {checkInPending && <PendingDot />}
                      </Button>
                    </DropdownMenuTrigger>
                  </IconLink>
                  <DropdownMenuContent align="end" className="min-w-[190px]">
                    <DropdownMenuItem onSelect={handleCheckInClick}>
                      <Calendar className="mr-2 h-4 w-4" /> Check-in Harian
                      {checkInPending && <span className="ml-auto h-2 w-2 rounded-full bg-red-500" aria-label="belum check-in" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={handleMissionsClick}>
                      <Target className="mr-2 h-4 w-4" /> Misi Harian
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <IconLink label={chatMentions ? "Chat Komunitas (ada yang me-mention kamu)" : "Chat Komunitas"}>
                  <Button variant="ghost" size="icon" asChild className="relative rounded-full">
                    <Link to="/chat" aria-label="Chat Komunitas"
                      className={cn(isActive("/chat") && "text-primary")}>
                      <MessageCircle className="h-5 w-5" />
                      {chatMentions > 0 && <PendingDot />}
                    </Link>
                  </Button>
                </IconLink>
                <IconLink label="Bookmark">
                  <Button variant="ghost" size="icon" asChild className="rounded-full">
                    <Link to="/bookmarks" aria-label="Bookmark"
                      className={cn(isActive("/bookmarks") && "text-primary")}>
                      <Bookmark className="h-5 w-5" />
                    </Link>
                  </Button>
                </IconLink>
                <AccountMenu />
              </div>
            </div>
          </TooltipProvider>

          {/* Mobile */}
          <div className="flex items-center gap-0.5 sm:gap-1 lg:hidden">
            {/* Layar sangat sempit (<350px) tidak muat; pencarian tetap ada di menu. */}
            <Button variant="ghost" size="icon" asChild className="rounded-full max-[349px]:hidden">
              <Link to="/search" aria-label="Cari" className={cn(isActive("/search") && "text-primary")}>
                <Search className="h-5 w-5" />
              </Link>
            </Button>
            <AccountMenu />
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => setIsOpen(!isOpen)}
              aria-label={isOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={isOpen}
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>
      </div>

      {isOpen && (
        // Tinggi maks dikurangi header (±4.5rem) + bottom navigation (±5rem + safe area) supaya
        // isi menu tidak tertutup bottom nav di layar pendek (iPhone SE/mini/11). Di md ke atas
        // bottom nav tidak tampil, jadi cukup dikurangi header.
        <div className="pointer-events-auto lg:hidden mx-auto mt-2 max-w-7xl rounded-3xl border border-border/70 bg-card/95 px-4 py-4 shadow-xl shadow-black/20 backdrop-blur-md animate-fade-in max-h-[calc(100dvh-10rem-env(safe-area-inset-bottom,0px))] md:max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain">
          <SearchBox className="mb-4" onNavigate={() => setIsOpen(false)} />
          <nav className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              {NAV.filter((entry): entry is NavItem => !isGroup(entry)).map((entry) => (
                <Link key={entry.to} to={entry.to}
                  className={cn(
                    "flex-1 rounded-xl px-3 py-2 text-center text-sm font-medium transition-colors",
                    isActive(entry.to) ? "bg-primary/15 text-primary ring-1 ring-primary/30" : "bg-muted/50 text-foreground/80 hover:text-primary"
                  )}>
                  {entry.label}
                </Link>
              ))}
            </div>
            {/* Anime & Komik berdampingan supaya menu tidak memanjang ke bawah. */}
            <div className="grid grid-cols-2 gap-4">
              {NAV.filter(isGroup).map((entry) => (
                <div key={entry.label}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    {entry.label}
                  </p>
                  <div className="flex flex-col gap-2.5 pl-1">
                    {entry.items.map((item) => (
                      <Link key={item.to} to={item.to} className={linkClass(isActive(item.to))}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
              <button onClick={handleCheckInClick} className={tileClass(false)}>
                <span className="relative">
                  <Calendar className="h-4 w-4" />
                  {checkInPending && <PendingDot />}
                </span>
                Check-in
              </button>
              <button onClick={handleMissionsClick} className={tileClass(false)}>
                <Target className="h-4 w-4" /> Misi Harian
              </button>
              {/* Chat & Bookmark sudah ada di bottom navigation HP; di tablet (md) tetap tampil di sini. */}
              <Link to="/chat" className={cn(tileClass(isActive("/chat")), "hidden md:flex")}>
                <span className="relative">
                  <MessageCircle className="h-4 w-4" />
                  {chatMentions > 0 && <PendingDot />}
                </span>
                Chat
              </Link>
              <Link to="/bookmarks" className={cn(tileClass(isActive("/bookmarks")), "hidden md:flex")}>
                <Bookmark className="h-4 w-4" /> Bookmark
              </Link>
              {/* Donasi dipindah ke sini; slotnya di bottom navigation dipakai Chat. */}
              <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={tileClass(false)}>
                <Heart className="h-4 w-4" /> Donasi
              </a>
              <a href={APP_DOWNLOAD_URL} className={tileClass(false)}>
                <Smartphone className="h-4 w-4" /> Unduh App
              </a>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-muted/50 pl-3 pr-1 py-1 text-sm font-medium text-foreground/80">
              Tema tampilan
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}

      {/* Dialogs */}
      <Suspense fallback={null}>
        {checkInOpen && <CheckInDialog open onOpenChange={setCheckInOpen} />}
        {missionsOpen && <MissionsDialog open onOpenChange={setMissionsOpen} />}
      </Suspense>
    </header>
  );
};

export default Header;
