import { useState, useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Tv2,
  BookOpen,
  Bookmark,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatMentions } from "@/hooks/useChatMentions";

/**
 * Kode halaman tujuan diunduh lebih awal (saat browser senggang, dan saat jari
 * menyentuh tab), supaya pindah halaman tidak menunggu 1-2 detik. Modul yang sama
 * dengan lazy() di App.tsx, jadi memakai chunk yang sama.
 */
const PREFETCH: Record<string, () => Promise<unknown>> = {
  "/latest-anime": () => import("@/pages/LatestAnime"),
  "/latest-comics": () => import("@/pages/LatestComics"),
  "/bookmarks": () => import("@/pages/Bookmarks"),
  "/chat": () => import("@/pages/Chat"),
};
const prefetched = new Set<string>();
const prefetchPage = (path: string) => {
  if (prefetched.has(path) || !PREFETCH[path]) return;
  prefetched.add(path);
  PREFETCH[path]().catch(() => prefetched.delete(path));
};

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  path: string;
  badge?: number;
}

const BottomNavigation = () => {
  const location = useLocation();
  const chatMentions = useChatMentions();
  const [activeTab, setActiveTab] = useState(location.pathname);

  useEffect(() => {
    setActiveTab(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    const run = () => Object.keys(PREFETCH).forEach(prefetchPage);
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 2000);
  }, []);

  const navItems: NavItem[] = [
    {
      id: "home",
      label: "Beranda",
      icon: Home,
      path: "/",
    },
    {
      id: "anime",
      label: "Anime",
      icon: Tv2,
      path: "/latest-anime",
    },
    {
      id: "comics",
      label: "Komik",
      icon: BookOpen,
      path: "/latest-comics",
    },
    {
      id: "bookmarks",
      label: "Bookmark",
      icon: Bookmark,
      path: "/bookmarks",
    },
    // Donasi dipindah ke menu ☰ di header.
    {
      id: "chat",
      label: "Chat",
      icon: MessageCircle,
      path: "/chat",
      badge: chatMentions,
    },
  ];

  return (
    // Floating pill, senada dengan header. Area di sekitar pill tidak menangkap klik.
    <div
      id="bottom-navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] md:hidden"
    >
      <nav
        aria-label="Navigasi utama"
        // touch-none: geseran kecil jari di atas nav tidak dianggap scroll halaman
        // (yang membatalkan tap), jadi satu kali tap selalu terbaca.
        className="pointer-events-auto mx-auto flex h-16 max-w-md touch-none select-none items-center justify-around rounded-full border border-border bg-card/90 px-1.5 shadow-lg shadow-black/40 backdrop-blur-md [-webkit-tap-highlight-color:transparent]"
      >
        {navItems.map((item) => {
          const isActive =
            activeTab === item.path ||
            (item.id === "home" && activeTab === "/") ||
            (item.id !== "home" && activeTab.startsWith(item.path));

          const Icon = item.icon;

          return (
            <Link
              key={item.id}
              to={item.path}
              aria-current={isActive ? "page" : undefined}
              className="relative flex h-[3.25rem] flex-1 flex-col items-center justify-center rounded-full outline-none transition-transform duration-100 active:scale-90 focus-visible:ring-2 focus-visible:ring-primary"
              onPointerDown={() => prefetchPage(item.path)}
              onClick={() => setActiveTab(item.path)}
            >
              {/* Latar pill tab aktif (bergeser halus antar tab) */}
              <AnimatePresence>
                {isActive && (
                  <motion.span
                    layoutId="bottomNavActive"
                    className="absolute inset-0 rounded-full bg-primary/15 ring-1 ring-primary/30"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </AnimatePresence>

              <span className="relative z-10">
                <Icon
                  className={cn(
                    "h-[22px] w-[22px] transition-colors duration-200",
                    isActive ? "text-primary" : "text-muted-foreground"
                  )}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                {!!item.badge && item.badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground ring-2 ring-card">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                )}
              </span>

              <span
                className={cn(
                  "relative z-10 mt-0.5 text-[10px] font-semibold leading-none transition-colors duration-200",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};

export default BottomNavigation;