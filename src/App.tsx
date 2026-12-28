import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { Suspense, lazy, useSyncExternalStore } from "react";
import { AnimatePresence, LazyMotion, MotionConfig, m as motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { ThemeProvider } from "next-themes";
import Index from "./pages/Index";
import ConditionalBottomNavigation from "./components/ConditionalBottomNavigation";
import InstallPrompt from "./components/InstallPrompt";
import MaintenanceScreen from "./components/notice/MaintenanceScreen";
import NoticeCenter from "./components/notice/NoticeCenter";
import ServerDownScreen from "./components/notice/ServerDownScreen";
import { useNotices } from "./hooks/useNotices";
import { useRouteTitle } from "./hooks/usePageTitle";
import { useScrollMemory } from "./hooks/useScrollMemory";
import { seedEmbeddedHome } from "./lib/embeddedHome";
import { isServerDown, subscribeServerStatus } from "./lib/serverStatus";

// Halaman selain beranda dimuat saat dibuka (code-splitting): hls.js, pembaca
// komik, dll. tidak ikut diunduh di kunjungan pertama.
const LatestAnime = lazy(() => import("./pages/LatestAnime"));
const TopAnime = lazy(() => import("./pages/TopAnime"));
const AnimeMovies = lazy(() => import("./pages/AnimeMovies"));
const AnimeDetails = lazy(() => import("./pages/AnimeDetails"));
const WatchEpisode = lazy(() => import("./pages/WatchEpisode"));
const SearchResults = lazy(() => import("./pages/SearchResults"));
const Schedule = lazy(() => import("./pages/Schedule"));
const NotFound = lazy(() => import("./pages/NotFound"));
const LatestComics = lazy(() => import("./pages/LatestComics"));
const PopularComics = lazy(() => import("./pages/PopularComics"));
const ComicDetails = lazy(() => import("./pages/ComicDetails"));
const ReadChapter = lazy(() => import("./pages/ReadChapter"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));
const Chat = lazy(() => import("./pages/Chat"));
const Profile = lazy(() => import("./pages/Profile"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const Collection = lazy(() => import("./pages/Collection"));
const Donghua = lazy(() => import("./pages/Donghua"));
const Genre = lazy(() => import("./pages/Genre"));
const Login = lazy(() => import("./pages/Login"));

const PageFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);
import { AuthProvider } from "@/contexts/AuthContext";

/** Link lama /episode/<slug>-episode-<n> → halaman anime <slug>. */
const LegacyEpisodeRedirect = () => {
  const { "*": rest = "" } = useParams();
  const slug = rest.replace(/\/+$/, "").replace(/-episode-\d+$/i, "");
  return <Navigate to={slug ? `/anime/${slug}` : "/"} replace />;
};

/** Link donghua lama /donghua/<slug-seri> & /donghua-episode/<slug-episode> → /anime/donghua-<slug-seri>. */
const LegacyDonghuaRedirect = () => {
  const { "*": rest = "" } = useParams();
  const slug = rest.split("/").filter(Boolean).pop()?.replace(/-episode-\d+.*$/i, "") ?? "";
  return <Navigate to={slug ? `/anime/donghua-${slug}` : "/donghua"} replace />;
};


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

seedEmbeddedHome(queryClient);

// Bagian animasi yang besar dimuat terpisah; komponen memakai `m`, bukan `motion`.
const loadMotionFeatures = () => import("./lib/motionFeatures").then((mod) => mod.default);

// Server hidup lagi: data yang gagal dimuat selama mati diminta ulang.
subscribeServerStatus(() => {
  if (!isServerDown()) queryClient.invalidateQueries();
});

// Transisi halaman: fade saja (opacity), TANPA transform.
// Setiap halaman merender <Header> yang `position: fixed`; transform (translate/
// scale) pada induknya membuat header ikut bergeser & membesar selama transisi.
const pageVariants = {
  initial: { opacity: 0 },
  in: { opacity: 1, transition: { duration: 0.2, ease: "easeOut" } },
  out: { opacity: 0, transition: { duration: 0.12, ease: "easeIn" } },
} as const;

/** Bungkus halaman: animasi fade + Suspense untuk halaman lazy (spinner tetap di dalam area yang ber-fade). */
const PageWrapper = ({ children }: { children: React.ReactNode }) => (
  <motion.div initial="initial" animate="in" exit="out" variants={pageVariants} className="min-h-full">
    <Suspense fallback={<PageFallback />}>{children}</Suspense>
  </motion.div>
);

const AppWithTransitions = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <LazyMotion features={loadMotionFeatures}>
      <AuthProvider>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <TooltipProvider>
            <Sonner position="top-right" />
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
      </LazyMotion>
    </QueryClientProvider>
  );
};

const AppRoutes = () => {
  const location = useLocation();
  const { maintenance, isFetching, refetch } = useNotices();
  const serverDown = useSyncExternalStore(subscribeServerStatus, isServerDown);
  // Dijalankan setelah halaman lama selesai menghilang (bukan saat masih animasi keluar).
  const settleScroll = useScrollMemory();
  useRouteTitle(location.pathname);

  if (serverDown) return <ServerDownScreen />;

  // Halaman dilepas seluruhnya supaya video yang sedang diputar ikut berhenti.
  if (maintenance) {
    return <MaintenanceScreen notice={maintenance} checking={isFetching} onRetry={refetch} />;
  }
  
  return (
    <>
      <div className="min-h-screen pb-safe-area md:pb-0">
        <MotionConfig reducedMotion="user">
        <AnimatePresence mode="wait" initial={false} onExitComplete={settleScroll}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<PageWrapper><Index /></PageWrapper>} />
            <Route path="/latest" element={<PageWrapper><LatestAnime /></PageWrapper>} />
            <Route path="/latest-anime" element={<PageWrapper><LatestAnime /></PageWrapper>} />
            <Route path="/top" element={<PageWrapper><TopAnime /></PageWrapper>} />
            <Route path="/movies" element={<PageWrapper><AnimeMovies /></PageWrapper>} />
            <Route path="/search" element={<PageWrapper><SearchResults /></PageWrapper>} />
            <Route path="/schedule" element={<PageWrapper><Schedule /></PageWrapper>} />
            <Route path="/donghua" element={<PageWrapper><Donghua /></PageWrapper>} />
            <Route path="/genre/:slug?" element={<PageWrapper><Genre kind="anime" /></PageWrapper>} />
            <Route path="/donghua/genre/:slug?" element={<PageWrapper><Genre kind="donghua" /></PageWrapper>} />
            <Route path="/comics/genre/:slug?" element={<PageWrapper><Genre kind="comic" /></PageWrapper>} />
            <Route path="/donghua/*" element={<LegacyDonghuaRedirect />} />
            <Route path="/donghua-episode/*" element={<LegacyDonghuaRedirect />} />
            <Route path="/anime/:animeId" element={<PageWrapper><AnimeDetails /></PageWrapper>} />
            <Route path="/watch/:animeId" element={<PageWrapper><WatchEpisode /></PageWrapper>} />
            <Route path="/episode/*" element={<LegacyEpisodeRedirect />} />
            <Route path="/login" element={<PageWrapper><Login /></PageWrapper>} />
            <Route path="/comics" element={<PageWrapper><LatestComics /></PageWrapper>} />
            <Route path="/latest-comics" element={<PageWrapper><LatestComics /></PageWrapper>} />
            <Route path="/comics/popular" element={<PageWrapper><PopularComics /></PageWrapper>} />
            <Route path="/comic/*" element={<PageWrapper><ComicDetails /></PageWrapper>} />
            <Route path="/read/*" element={<PageWrapper><ReadChapter /></PageWrapper>} />
            <Route path="/bookmarks" element={<PageWrapper><Bookmarks /></PageWrapper>} />
            <Route path="/chat" element={<PageWrapper><Chat /></PageWrapper>} />
            <Route path="/profile" element={<PageWrapper><Profile /></PageWrapper>} />
            <Route path="/u/:uid" element={<PageWrapper><UserProfile /></PageWrapper>} />
            <Route path="/koleksi" element={<PageWrapper><Collection /></PageWrapper>} />
            <Route path="*" element={<PageWrapper><NotFound /></PageWrapper>} />
          </Routes>
        </AnimatePresence>
        </MotionConfig>
      </div>
      <ConditionalBottomNavigation />
      <InstallPrompt />
      <NoticeCenter />
    </>
  );
};

const App = () => <AppWithTransitions />;

export default App;