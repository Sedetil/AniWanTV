import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bookmark, Calendar, ChevronDown, Heart, Menu, MessageCircle, Smartphone, Target, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckInDialog } from "./CheckInDialog";
import { MissionsDialog } from "./MissionsDialog";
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

interface NavItem {
  to: string;
  label: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

// Menu utama dikelompokkan supaya header tidak memuat 8 link sejajar.
// Donghua disembunyikan sementara: API lama (Railway) sedang mati.
const NAV: (NavItem | NavGroup)[] = [
  { to: "/", label: "Beranda" },
  {
    label: "Anime",
    items: [
      { to: "/latest", label: "Terbaru" },
      { to: "/top", label: "Top Anime" },
      { to: "/schedule", label: "Jadwal Rilis" },
    ],
  },
  {
    label: "Komik",
    items: [
      { to: "/comics", label: "Terbaru" },
      { to: "/comics/popular", label: "Populer" },
    ],
  },
];

const isGroup = (entry: NavItem | NavGroup): entry is NavGroup => "items" in entry;

const linkClass = (active: boolean) =>
  cn(
    "text-sm font-medium transition-colors whitespace-nowrap",
    active ? "text-primary" : "text-foreground/80 hover:text-primary"
  );

/** Link menu desktop di dalam pill: warna sama, ditambah sorotan bulat. */
const pillLinkClass = (active: boolean) =>
  cn(linkClass(active), "rounded-full px-3 py-1.5", active ? "bg-primary/10" : "hover:bg-muted/60");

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

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname === to);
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
        <div className="flex h-14 items-center justify-between gap-4 pl-5 pr-2 md:h-[4.25rem] md:pl-6 md:pr-3">
          <Link to="/" className="flex items-center space-x-2 shrink-0">
            <span className="text-2xl font-bold text-gradient">AniWanTV</span>
          </Link>

          {/* Desktop */}
          <TooltipProvider delayDuration={200}>
            <div className="hidden lg:flex flex-1 items-center justify-between gap-6 min-w-0">
              <nav className="flex items-center gap-1 pl-2">
                {NAV.map((entry) =>
                  isGroup(entry) ? (
                    <DropdownMenu key={entry.label} modal={false}>
                      <DropdownMenuTrigger
                        className={cn(pillLinkClass(groupActive(entry)), "flex items-center gap-1 outline-none")}
                      >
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
                    <Link key={entry.to} to={entry.to} className={pillLinkClass(isActive(entry.to))}>
                      {entry.label}
                    </Link>
                  )
                )}
              </nav>

              <div className="flex items-center gap-1">
                <SearchBox className="w-[220px] xl:w-[280px] mr-2" />
                <IconLink label={checkInPending ? "Check-in Harian (belum check-in hari ini)" : "Check-in Harian"}>
                  <Button variant="ghost" size="icon" onClick={handleCheckInClick} className="relative rounded-full">
                    <Calendar className="h-5 w-5" />
                    {checkInPending && <PendingDot />}
                  </Button>
                </IconLink>
                <IconLink label="Misi Harian">
                  <Button variant="ghost" size="icon" onClick={handleMissionsClick} className="rounded-full">
                    <Target className="h-5 w-5" />
                  </Button>
                </IconLink>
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
                <IconLink label="Unduh aplikasi Android">
                  <Button variant="ghost" size="icon" asChild className="rounded-full">
                    <a href={APP_DOWNLOAD_URL} aria-label="Unduh aplikasi Android">
                      <Smartphone className="h-5 w-5" />
                    </a>
                  </Button>
                </IconLink>
                <ThemeToggle />
                <AccountMenu />
              </div>
            </div>
          </TooltipProvider>

          {/* Mobile */}
          <div className="flex items-center gap-1 lg:hidden">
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
        <div className="pointer-events-auto lg:hidden mx-auto mt-2 max-w-7xl rounded-3xl border border-border/70 bg-card/95 px-4 py-5 shadow-xl shadow-black/20 backdrop-blur-md animate-fade-in max-h-[calc(100dvh-6rem)] overflow-y-auto">
          <SearchBox className="mb-5" onNavigate={() => setIsOpen(false)} />
          <nav className="flex flex-col gap-5">
            {NAV.map((entry) =>
              isGroup(entry) ? (
                <div key={entry.label}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    {entry.label}
                  </p>
                  <div className="flex flex-col gap-3 pl-1">
                    {entry.items.map((item) => (
                      <Link key={item.to} to={item.to} className={linkClass(isActive(item.to))}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link key={entry.to} to={entry.to} className={linkClass(isActive(entry.to))}>
                  {entry.label}
                </Link>
              )
            )}
            <button onClick={handleCheckInClick}
              className={cn(linkClass(false), "flex items-center gap-2 text-left")}>
              <span className="relative">
                <Calendar className="h-4 w-4" />
                {checkInPending && <PendingDot />}
              </span>
              Check-in Harian
            </button>
            <button onClick={handleMissionsClick}
              className={cn(linkClass(false), "flex items-center gap-2 text-left")}>
              <Target className="h-4 w-4" /> Misi Harian
            </button>
            <Link to="/chat" className={cn(linkClass(isActive("/chat")), "flex items-center gap-2")}>
              <span className="relative">
                <MessageCircle className="h-4 w-4" />
                {chatMentions > 0 && <PendingDot />}
              </span>
              Chat Komunitas
            </Link>
            <Link to="/bookmarks" className={cn(linkClass(isActive("/bookmarks")), "flex items-center gap-2")}>
              <Bookmark className="h-4 w-4" /> Bookmark
            </Link>
            {/* Donasi dipindah ke sini; slotnya di bottom navigation dipakai Chat. */}
            <a href={DONATE_URL} target="_blank" rel="noopener noreferrer"
              className={cn(linkClass(false), "flex items-center gap-2")}>
              <Heart className="h-4 w-4" /> Donasi
            </a>
            <div className="flex items-center justify-between pt-4 border-t border-border">
              <a href={APP_DOWNLOAD_URL}
                className="flex items-center gap-2 text-sm font-medium text-foreground/80 hover:text-primary">
                <Smartphone className="h-4 w-4" /> Unduh aplikasi Android
              </a>
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}

      {/* Dialogs */}
      <CheckInDialog open={checkInOpen} onOpenChange={setCheckInOpen} />
      <MissionsDialog open={missionsOpen} onOpenChange={setMissionsOpen} />
    </header>
  );
};

export default Header;
