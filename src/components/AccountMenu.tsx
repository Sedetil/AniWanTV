import { Link, useLocation } from "react-router-dom";
import { Crown, Flame, LogIn, LogOut, Moon, Smartphone, Sparkles, Sun, Ticket, User as UserIcon, UserCircle } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useTicketStatus } from "@/hooks/useTickets";
import { useCheckInStatus } from "@/hooks/useRewards";
import { APP_DOWNLOAD_URL } from "@/lib/constants";

/** Tombol "Masuk" untuk tamu, atau menu akun (tiket, premium, keluar). */
const AccountMenu = () => {
  const { user, profile, loading, signOut } = useAuth();
  const location = useLocation();
  const { data: status } = useTicketStatus();
  const { data: checkIn } = useCheckInStatus();
  const topBadge = checkIn?.badges?.[checkIn.badges.length - 1];
  const { theme, setTheme } = useTheme();

  if (loading) return <div className="h-9 w-9" />;

  if (!user) {
    return (
      <Button
        asChild
        size="sm"
        className="h-9 rounded-full px-3 font-semibold sm:px-4 shadow-md shadow-primary/30"
      >
        <Link to="/login" state={{ from: location.pathname + location.search }}>
          <LogIn className="hidden h-4 w-4 sm:block" /> Masuk
        </Link>
      </Button>
    );
  }

  const name = profile?.username || user.displayName || user.email || "Akun";
  const photo = profile?.photoUrl || user.photoURL;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Menu akun">
          {photo ? (
            <img src={photo} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <UserIcon className="h-5 w-5" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-1">
          <p className="truncate">{name}</p>
          {user.email && user.email !== name && (
            <p className="text-xs font-normal text-muted-foreground truncate">{user.email}</p>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5 text-sm flex items-center gap-2">
          {status?.isPremium || profile?.isPremium ? (
            <><Crown className="h-4 w-4 text-amber-500" /> Premium aktif</>
          ) : (
            <><Ticket className="h-4 w-4 text-primary" /> {status?.tickets ?? "–"} tiket</>
          )}
        </div>
        {checkIn && (
          <div className="px-2 pb-1.5 text-sm flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-500" /> Streak {checkIn.currentStreak} hari
            {topBadge && (
              <span className="ml-auto rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-500">
                {topBadge.badge}
              </span>
            )}
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <UserCircle className="mr-2 h-4 w-4" /> Profil saya
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/koleksi">
            <Sparkles className="mr-2 h-4 w-4" /> Level & Koleksi
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
          {theme === "dark" ? "Mode terang" : "Mode gelap"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={APP_DOWNLOAD_URL}>
            <Smartphone className="mr-2 h-4 w-4" /> Unduh aplikasi Android
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await signOut();
            toast.success("Berhasil keluar");
          }}
        >
          <LogOut className="mr-2 h-4 w-4" /> Keluar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AccountMenu;
