import { Link, useLocation } from "react-router-dom";
import { Crown, LogOut, Ticket, User as UserIcon } from "lucide-react";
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

/** Tombol "Masuk" untuk tamu, atau menu akun (tiket, premium, keluar). */
const AccountMenu = () => {
  const { user, profile, loading, signOut } = useAuth();
  const location = useLocation();
  const { data: status } = useTicketStatus();

  if (loading) return <div className="h-9 w-9" />;

  if (!user) {
    return (
      <Link to="/login" state={{ from: location.pathname + location.search }}>
        <Button size="sm" variant="outline">Masuk</Button>
      </Link>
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
