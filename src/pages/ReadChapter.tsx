import { useState, useEffect, useRef } from "react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useQuery } from "@tanstack/react-query";
import { useLocation, Link, useNavigate } from "react-router-dom";
import { fetchChapterImages, fetchComicDetails } from "@/api/animeApi";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  List,
  ArrowUp,
  RotateCw,
  Menu,
  Settings,
  X,
  Maximize2,
  Minimize2,
  Music,
  Home,
  Book,
  Search,
  ArrowLeft,
  MoreVertical,
  Rows3,
  Columns3,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { useHotkeys } from "react-hotkeys-hook";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { extractChapterNumber } from "@/utils/bookmarkUtils";
import { recordBookmarkProgress } from "@/services/bookmarks";
import { m as motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import CommentSection from "@/components/community/CommentSection";
import { chapterThreadKey } from "@/api/community";
import { chapterApiUrl, chapterImageSrc, chapterPath as chapterRoute, chapterSlugFromUrl, comicPath, comicSlugFromUrl, providerOf } from "@/lib/comicRoutes";
import {
  extractChapterNumber as chapterNumberOf,
  getComicProgress,
  normalizeChapterNum,
  normalizeComicSlug,
  saveComicProgress,
} from "@/services/comicProgress";

const ReadChapter = () => {
  const location = useLocation();
  const navigate = useNavigate();
  // Path relatif: backend melengkapi domain sumber komik (lihat comic-validator.ts).
  const chapterSlug = decodeURIComponent(location.pathname.replace("/read/", ""));
  const chapterUrl = chapterApiUrl(chapterSlug);
  const providerId = providerOf(chapterSlug);
  const { user } = useAuth();
  const [showControls, setShowControls] = useState(true);
  const [imageLoadStatus, setImageLoadStatus] = useState<Record<number, boolean>>({});
  const [imageErrorStatus, setImageErrorStatus] = useState<Record<number, boolean>>({});
  const [retryCount, setRetryCount] = useState<Record<number, number>>({});
  const [preloadedImages, setPreloadedImages] = useState<Set<string>>(new Set());
  const [connectionSpeed, setConnectionSpeed] = useState<'slow' | 'medium' | 'fast'>('medium');
  const [showSettings, setShowSettings] = useState(false);
  const [showChapterList, setShowChapterList] = useState(false);
  const [readingMode, setReadingMode] = useState<"vertical" | "horizontal">(
    (localStorage.getItem("readingMode") as "vertical" | "horizontal") || "vertical"
  );
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [showChapterSearch, setShowChapterSearch] = useState(false);
  
  // Kontrol tampil saat dibuka; sembunyi saat gulir ke bawah, muncul lagi saat
  // gulir ke atas, mendekati akhir chapter, atau saat layar diketuk.
  const [isUIVisible, setIsUIVisible] = useState(true);
  const [showHint, setShowHint] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [scrollY, setScrollY] = useState(0);
  // Rasio tinggi/lebar tiap gambar (mode horizontal: halaman biasa vs strip webtoon).
  const [pageAspect, setPageAspect] = useState<Record<number, number>>({});
  const horizontalRef = useRef(false);
  horizontalRef.current = readingMode === "horizontal";
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["chapterImages", chapterUrl],
    queryFn: () => fetchChapterImages(chapterUrl),
    enabled: !!chapterUrl,
    staleTime: 1000 * 60 * 5,
  });

  const { data: comicData, isLoading: isLoadingComic } = useQuery({
    queryKey: [
      "comicDetails",
      data?.navigation?.chapter_list ? comicSlugFromUrl(data.navigation.chapter_list) : "",
    ],
    queryFn: () => fetchComicDetails(data?.navigation?.chapter_list || ""),
    enabled: !!data?.navigation?.chapter_list,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    
    // Detect connection speed
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      if (connection) {
        const effectiveType = connection.effectiveType || '4g';
        if (effectiveType === 'slow-2g' || effectiveType === '2g') {
          setConnectionSpeed('slow');
        } else if (effectiveType === '3g') {
          setConnectionSpeed('medium');
        } else {
          setConnectionSpeed('fast');
        }
      }
    }
    
    setIsUIVisible(true);
    setCurrentPage(1);

    // Petunjuk sekali untuk pembaca baru.
    if (!localStorage.getItem('readingModeHintSeen')) {
      setShowHint(true);
      const t = setTimeout(() => {
        setShowHint(false);
        localStorage.setItem('readingModeHintSeen', 'true');
      }, 3500);
      return () => clearTimeout(t);
    }
  }, [chapterUrl]);

  const titleChapter = data?.title ? chapterNumberOf(data.title, chapterUrl) : "";
  usePageTitle(comicData?.title && titleChapter ? `${comicData.title} Chapter ${titleChapter}` : data?.title);

  // Tampil/sembunyi kontrol: arah gulir + ketuk layar.
  useEffect(() => {
    // Mode vertikal menggulir window; mode horizontal menggulir tiap slide sendiri.
    let lastY = 0;
    let lastSource: EventTarget | null = null;
    const handleScroll = (event: Event) => {
      const el =
        event.target instanceof HTMLElement && event.target.dataset.slide !== undefined ? event.target : null;
      if (!el && event.target !== document) return;
      const y = el ? el.scrollTop : window.scrollY;
      const max = el ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
      if (event.target !== lastSource) {
        lastSource = event.target;
        lastY = y;
        return;
      }
      const delta = y - lastY;
      const nearEnd = y >= max - 160;
      if (nearEnd || y < 80) setIsUIVisible(true);
      else if (delta > 12) setIsUIVisible(false);
      else if (delta < -12) setIsUIVisible(true);
      if (Math.abs(delta) > 12 || nearEnd) lastY = y;
    };

    // Ketukan pada halaman komik (bukan pada kontrol/dialog):
    // mode horizontal → kiri/kanan pindah halaman, tengah toggle kontrol.
    const handleTap = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest("[data-reader-ui], button, a, input, [role=menu], [role=dialog]")) return;
      if (!target.closest("[data-reader-content]")) return;
      if (horizontalRef.current) {
        const x = event.clientX / window.innerWidth;
        if (x < 0.3) return goToPage.current(-1);
        if (x > 0.7) return goToPage.current(1);
      }
      setIsUIVisible((v) => !v);
    };

    document.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    document.addEventListener("click", handleTap);
    return () => {
      document.removeEventListener("scroll", handleScroll, { capture: true });
      document.removeEventListener("click", handleTap);
    };
  }, []);


  // Update progress when chapter loads
  useEffect(() => {
    if (data?.title && comicData?.title) {
      const comicSlug = comicSlugFromUrl(data.navigation?.chapter_list || "");
      if (comicSlug) {
        // Normalize slug for consistent bookmark ID
        const normalizedSlug = comicSlug.trim().toLowerCase();
        
        // Hanya bookmark yang sudah disimpan user yang diperbarui (tidak dibuat otomatis).
        const chapterNumber = extractChapterNumber(data.title);
        recordBookmarkProgress(normalizedSlug, chapterNumber);
      }
    }
  }, [data?.title, comicData?.title]);

  // ── Progres baca (sama dengan aplikasi: comic_reading_progress) ──
  const progressComicId = data?.navigation?.chapter_list ? normalizeComicSlug(data.navigation.chapter_list) : "";
  const progressChapterId = data?.title ? normalizeChapterNum(chapterNumberOf(data.title, chapterUrl)) : "";
  const totalPages = data?.images?.length ?? 0;
  // Pindah halaman di mode horizontal (step: -1 / +1).
  const goToPage = useRef<(step: number) => void>(() => {});
  goToPage.current = (step: number) => {
    const target = Math.min(Math.max(currentPage + step, 1), totalPages || 1);
    if (target === currentPage) return;
    const el = document.querySelector<HTMLElement>(`[data-page="${target}"]`);
    const scroller = scrollerRef.current;
    if (el && scroller) scroller.scrollTo({ left: el.offsetLeft, behavior: "smooth" });
  };

  const currentPageRef = useRef(1);
  const savedPageRef = useRef(0);
  const resumeTargetRef = useRef<number | null>(null);
  const resumeDoneRef = useRef(false);
  const progressMetaRef = useRef({ comicTitle: "", comicImageUrl: "", chapterTitle: "" });
  progressMetaRef.current = {
    comicTitle: comicData?.title || "",
    comicImageUrl: comicData?.image_url || "",
    chapterTitle: data?.title || "",
  };

  const persistReadProgress = useRef<() => void>(() => {});
  persistReadProgress.current = () => {
    if (!progressComicId || !progressChapterId || !totalPages || !resumeDoneRef.current) return;
    const page = currentPageRef.current;
    if (page === savedPageRef.current) return;
    savedPageRef.current = page;
    void saveComicProgress({
      providerId,
      comicId: progressComicId,
      chapterId: progressChapterId,
      chapterUrl,
      lastReadPage: page,
      totalPages,
      ...progressMetaRef.current,
    });
  };

  // Ambil progres tersimpan → tentukan halaman lanjutan.
  useEffect(() => {
    resumeDoneRef.current = false;
    resumeTargetRef.current = null;
    savedPageRef.current = 0;
    currentPageRef.current = 1;
    if (!progressComicId || !progressChapterId || !totalPages) return;
    let cancelled = false;
    getComicProgress(providerId, progressComicId, progressChapterId).then((saved) => {
      if (cancelled) return;
      if (saved && !saved.isCompleted && saved.lastReadPage > 1 && saved.lastReadPage <= totalPages) {
        resumeTargetRef.current = saved.lastReadPage;
        savedPageRef.current = saved.lastReadPage;
      } else {
        resumeDoneRef.current = true;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [providerId, progressComicId, progressChapterId, totalPages, user?.uid]);

  // Gulir ke halaman lanjutan setelah gambarnya termuat.
  useEffect(() => {
    const target = resumeTargetRef.current;
    if (resumeDoneRef.current || target === null || !imageLoadStatus[target - 1]) return;
    const el = document.querySelector(`[data-page="${target}"]`);
    el?.scrollIntoView({ behavior: "auto", block: "start", inline: "start" });
    currentPageRef.current = target;
    resumeDoneRef.current = true;
  }, [imageLoadStatus]);

  // Lacak halaman yang sedang terlihat; simpan dengan jeda 1,5 detik.
  useEffect(() => {
    if (!totalPages) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (!visible.length) return;
        const page = Math.max(...visible.map((e) => Number((e.target as HTMLElement).dataset.page) || 1));
        setCurrentPage(page);
        if (!resumeDoneRef.current) return;
        currentPageRef.current = page;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => persistReadProgress.current(), 1500);
      },
      // Garis tengah layar: halaman komik bisa jauh lebih tinggi dari viewport,
      // jadi threshold berbasis rasio tidak pernah tercapai. Mode horizontal memakai
      // garis tengah vertikal di dalam penggulir slide.
      readingMode === "horizontal"
        ? { root: scrollerRef.current, rootMargin: "0px -50% 0px -50%", threshold: 0 }
        : { rootMargin: "-50% 0px -50% 0px", threshold: 0 }
    );
    document.querySelectorAll("[data-page]").forEach((el) => observer.observe(el));
    const flush = () => persistReadProgress.current();
    window.addEventListener("pagehide", flush);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [totalPages, chapterUrl, readingMode]);

  // Mode horizontal: panah pindah halaman dulu, baru chapter di halaman pertama/terakhir.
  useHotkeys("left", () => {
    if (readingMode === "horizontal" && currentPage > 1) return goToPage.current(-1);
    if (data?.navigation?.prev_chapter) {
      navigate(chapterRoute(data.navigation.prev_chapter));
    }
  }, [data?.navigation?.prev_chapter, readingMode, currentPage]);

  useHotkeys("right", () => {
    if (readingMode === "horizontal" && currentPage < totalPages) return goToPage.current(1);
    if (data?.navigation?.next_chapter) {
      navigate(chapterRoute(data.navigation.next_chapter));
    }
  }, [data?.navigation?.next_chapter, readingMode, currentPage, totalPages]);

  useHotkeys("esc", () => {
    if (data?.navigation?.chapter_list) {
      navigate(comicPath(data.navigation.chapter_list), { state: location.state });
    }
  }, [data?.navigation?.chapter_list]);

  useHotkeys("f", () => {
    setIsFullScreen((prev) => !prev);
  });

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0);
      setScrollY(scrollTop);
    };

    window.addEventListener("scroll", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("readingMode", readingMode);
  }, [readingMode]);

  const handleImageLoad = (index: number) => {
    setImageLoadStatus((prev) => ({ ...prev, [index]: true }));
    setImageErrorStatus((prev) => ({ ...prev, [index]: false }));
  };

  // Percobaan ulang: `src` dikendalikan React lewat nomor percobaan (imgAttempt),
  // bukan dengan menempelkan "?retry=" ke src di DOM (itu merusak URL ber-query
  // dan src kosong sempat jatuh ke URL halaman).
  const retryRef = useRef<Record<number, number>>({});
  const [imgAttempt, setImgAttempt] = useState<Record<number, number>>({});
  const retryTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const bumpAttempt = (index: number) =>
    setImgAttempt((prev) => ({ ...prev, [index]: (prev[index] || 0) + 1 }));

  const imageSrc = (url: string, index: number) => {
    const base = chapterImageSrc(url, providerId);
    const attempt = imgAttempt[index] || 0;
    return attempt ? `${base}${base.includes("?") ? "&" : "?"}_r=${attempt}` : base;
  };

  // Reset status gambar saat pindah chapter (komponen tidak di-remount).
  useEffect(() => {
    retryTimersRef.current.forEach(clearTimeout);
    retryTimersRef.current = [];
    retryRef.current = {};
    setImgAttempt({});
    setRetryCount({});
    setImageLoadStatus({});
    setImageErrorStatus({});
    setPageAspect({});
    setPreloadedImages(new Set());
    return () => retryTimersRef.current.forEach(clearTimeout);
  }, [chapterUrl]);

  const handleImageError = (index: number) => {
    // Auto-retry (maks 3x, jeda 1s/2s/3s); setelah itu tampilkan tombol Retry.
    const done = retryRef.current[index] || 0;
    if (done >= 3) {
      setImageErrorStatus((prev) => ({ ...prev, [index]: true }));
      return;
    }
    retryTimersRef.current.push(
      setTimeout(() => {
        retryRef.current[index] = done + 1;
        setRetryCount((prev) => ({ ...prev, [index]: done + 1 }));
        bumpAttempt(index);
      }, 1000 * (done + 1))
    );
  };

  const manualRetryImage = (index: number) => {
    retryRef.current[index] = 0;
    setImageErrorStatus((prev) => ({ ...prev, [index]: false }));
    setRetryCount((prev) => ({ ...prev, [index]: 0 }));
    bumpAttempt(index);
  };

  // Preload adjacent images for smoother reading experience
  const preloadAdjacentImages = (currentIndex: number) => {
    if (!data?.images) return;
    
    // Adjust preloading strategy based on connection speed
    let preloadIndices: number[] = [];
    
    if (connectionSpeed === 'slow') {
      // Only preload next image on slow connections
      preloadIndices = [currentIndex + 1];
    } else if (connectionSpeed === 'medium') {
      // Preload previous and next on medium connections
      preloadIndices = [currentIndex - 1, currentIndex + 1];
    } else {
      // Preload more aggressively on fast connections
      preloadIndices = [
        currentIndex - 1, // Previous image
        currentIndex + 1, // Next image
        currentIndex + 2, // Next next image
      ];
    }
    
    preloadIndices.forEach((index) => {
      if (
        index >= 0 &&
        index < data.images.length &&
        !preloadedImages.has(data.images[index].url)
      ) {
        const img = new Image();
        img.src = chapterImageSrc(data.images[index].url, providerId);
        setPreloadedImages((prev) => new Set(prev).add(data.images[index].url));
      }
    });
  };

  // Preload images when component mounts or when current image loads
  useEffect(() => {
    const loadedIndexes = Object.keys(imageLoadStatus).filter(
      (index) => imageLoadStatus[parseInt(index)]
    );
    
    if (loadedIndexes.length > 0) {
      const lastIndex = Math.max(...loadedIndexes.map(Number));
      preloadAdjacentImages(lastIndex);
    }
  }, [imageLoadStatus, data?.images]);

  const calculateProgress = () => {
    if (!data?.images?.length) return 0;
    const loadedCount = Object.values(imageLoadStatus).filter(Boolean).length;
    return Math.round((loadedCount / data.images.length) * 100);
  };

  const openLoFiPlaylist = () => {
    window.open(
      "https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM?si=2c7b79e9d7e94e4b",
      "_blank"
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 pt-16 md:pt-20 lg:pt-24">
          <div className="container mx-auto px-4 py-6 sm:px-6 md:px-8 sm:py-8">
            <div className="flex flex-col items-center justify-center mb-6">
              <div className="w-16 h-16 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
              <p className="mt-4 text-lg font-medium">Memuat chapter...</p>
            </div>
            <div className="space-y-4 sm:space-y-6">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="w-full h-64 sm:h-80 md:h-96 rounded-lg" />
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 pt-16 md:pt-20 lg:pt-24">
          <div className="container mx-auto px-4 py-6 sm:px-6 md:px-8 sm:py-8">
            <div className="text-center p-6 sm:p-8 rounded-lg shadow-lg bg-background border border-red-200 dark:border-red-800">
              <h2 className="text-xl sm:text-2xl font-bold text-red-500 mb-4">Chapter tidak bisa dimuat</h2>
              <p className="mb-6 text-muted-foreground">
                {error.message || "Gambar chapter gagal dimuat."}
              </p>
              <Button onClick={() => refetch()} className="inline-flex items-center">
                <RotateCw className="h-4 w-4 mr-2" />
                Coba lagi
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!data) return null;

  const allImagesLoaded =
    data.images &&
    data.images.length > 0 &&
    Object.keys(imageLoadStatus).length === data.images.length &&
    Object.values(imageLoadStatus).every(Boolean);

  const horizontal = readingMode === "horizontal";
  const chapterNum = chapterNumberOf(data.title || "", chapterUrl);
  const chapterLabel = chapterNum ? `Chapter ${chapterNum}` : data.title;
  const readPercent =
    readingMode === "horizontal" && totalPages ? (currentPage / totalPages) * 100 : scrollProgress;
  const atEnd = totalPages > 0 && (readPercent >= 98 || currentPage >= totalPages);
  const goBack = () => {
    if (data.navigation?.chapter_list) navigate(comicPath(data.navigation.chapter_list), { state: location.state });
    else navigate(-1);
  };

  const filteredChapters = comicData?.chapters?.filter((chapter) =>
    chapter.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {!isFullScreen && (
        <ReaderTopBar
          visible={isUIVisible}
          comicTitle={comicData?.title || (isLoadingComic ? "" : data.title)}
          chapterLabel={chapterLabel}
          currentPage={currentPage}
          totalPages={totalPages}
          readPercent={readPercent}
          loadedPercent={allImagesLoaded ? 100 : calculateProgress()}
          onBack={goBack}
          onFullscreen={() => setIsFullScreen(true)}
          onMusic={openLoFiPlaylist}
          onSettings={() => setShowSettings(true)}
        />
      )}
      <main className={`flex-1 ${!isFullScreen ? "pt-[4.5rem] sm:pt-20 pb-32" : "pt-0"} relative`}>
        {showSettings && (
          <div
            data-reader-ui
            className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setShowSettings(false)}
          >
            <div
              className="bg-card border border-border rounded-2xl shadow-xl p-4 sm:p-6 max-w-sm sm:max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base sm:text-lg font-semibold">Pengaturan Baca</h3>
                <Button variant="ghost" size="icon" aria-label="Tutup" onClick={() => setShowSettings(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-sm font-medium">Arah Baca</p>
                  <div className="flex gap-2">
                    <Button
                      variant={readingMode === "vertical" ? "default" : "outline"}
                      onClick={() => setReadingMode("vertical")}
                      className="flex-1 text-sm"
                    >
                      Vertikal
                    </Button>
                    <Button
                      variant={readingMode === "horizontal" ? "default" : "outline"}
                      onClick={() => setReadingMode("horizontal")}
                      className="flex-1 text-sm"
                    >
                      Horizontal
                    </Button>
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Pintasan Keyboard</p>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>← Panah kiri: chapter sebelumnya (horizontal: halaman sebelumnya)</p>
                    <p>→ Panah kanan: chapter berikutnya (horizontal: halaman berikutnya)</p>
                    <p>Esc: kembali ke daftar chapter</p>
                    <p>F: layar penuh</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {showChapterList && comicData && (
          <div
            data-reader-ui
            className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setShowChapterList(false)}
          >
            <div
              className="bg-card border border-border rounded-2xl shadow-xl p-4 sm:p-6 max-w-sm sm:max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center">
                  <Book className="h-5 w-5 mr-2" />
                  <h3 className="text-base sm:text-lg font-semibold">Daftar Chapter</h3>
                </div>
                <Button variant="ghost" size="icon" aria-label="Tutup" onClick={() => setShowChapterList(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="mb-4">
                <input
                  type="text"
                  placeholder="Cari chapter..."
                  className="w-full rounded-full border border-border bg-muted/50 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <ScrollArea className="h-[300px] md:h-[400px]">
                <div className="space-y-2 pr-4">
                  {filteredChapters?.map((chapter) => (
                    <Link
                      key={chapter.url}
                      to={chapterRoute(chapter.url)}
                      onClick={() => {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                        setShowChapterList(false);
                      }}
                    >
                      <Card
                        className={`hover:bg-accent/50 transition-colors border-muted/50 ${
                          chapterSlugFromUrl(chapter.url) === chapterSlug
                            ? "bg-primary/10 border-primary/50"
                            : ""
                        }`}
                      >
                        <CardContent className="p-3 md:p-4 flex justify-between items-center">
                          <h4 className="font-medium text-sm md:text-base line-clamp-1">
                            {chapter.title}
                          </h4>
                          <span className="text-xs md:text-sm text-muted-foreground whitespace-nowrap ml-2">
                            {chapter.update_time}
                          </span>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </div>
        )}
        <div className={`container mx-auto px-2 sm:px-4 md:px-6 ${isFullScreen ? "max-w-full px-0" : "py-4 sm:py-6 md:py-8"}`}>
          {/* Chapter Search Bar */}
          {showChapterSearch && !isFullScreen && (
            <div className="mb-4 sm:mb-6 bg-muted/30 p-3 sm:p-4 rounded-lg">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Cari chapter..."
                  className="pl-10 pr-4 py-2 w-full text-sm border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              {/* Quick Chapter Navigation */}
              {searchQuery && comicData?.chapters && (
                <div className="mt-3 max-h-40 overflow-y-auto">
                  <div className="space-y-1">
                    {comicData.chapters
                      .filter((chapter) =>
                        chapter.title.toLowerCase().includes(searchQuery.toLowerCase())
                      )
                      .slice(0, 5) // Show only top 5 results
                      .map((chapter) => (
                        <Link
                          key={chapter.url}
                          to={chapterRoute(chapter.url)}
                          onClick={() => {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                            setShowChapterSearch(false);
                            setSearchQuery("");
                          }}
                          className="block p-2 rounded hover:bg-accent/50 transition-colors"
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-sm truncate">{chapter.title}</span>
                            <span className="text-xs text-muted-foreground ml-2 whitespace-nowrap">
                              {chapter.update_time}
                            </span>
                          </div>
                        </Link>
                      ))}
                  </div>
                  
                  {comicData.chapters.filter((chapter) =>
                    chapter.title.toLowerCase().includes(searchQuery.toLowerCase())
                  ).length === 0 && (
                    <p className="text-sm text-muted-foreground p-2 text-center">
                      Chapter "{searchQuery}" tidak ditemukan
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          
          {/* Mode horizontal: penggulir layar penuh; tiap slide setinggi layar dengan
              gulir vertikal sendiri, jadi setiap halaman dimulai dari atas. */}
          <div
            data-reader-content
            ref={scrollerRef}
            className={
              horizontal
                ? "fixed inset-0 z-0 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory bg-background [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                : "space-y-2 sm:space-y-4"
            }
          >
            {data.images && data.images.length > 0 ? (
              data.images.map((image, index) => {
                // Halaman biasa (rasio ≤ 2.2) dimuat utuh setinggi layar; strip webtoon
                // dibuat selebar layar dan digulir ke bawah di dalam slidenya.
                const fitPage = horizontal && (pageAspect[index] ?? 0) > 0 && pageAspect[index] <= 2.2;
                return (
                <div
                  key={index}
                  data-page={index + 1}
                  {...(horizontal ? { "data-slide": "" } : {})}
                  className={
                    horizontal
                      ? cn(
                          "h-full w-full shrink-0 snap-center snap-always overflow-y-auto overscroll-contain px-2 sm:px-6",
                          isFullScreen ? "py-0" : "pt-[4.5rem] sm:pt-20 pb-24",
                          fitPage ? "flex items-center justify-center" : "flex justify-center"
                        )
                      : "flex justify-center"
                  }
                >
                  <div
                    className={cn(
                      "relative group",
                      fitPage ? "flex h-full w-full items-center justify-center" : "w-full max-w-[800px]",
                      horizontal && !fitPage && "h-fit"
                    )}
                  >
                    {/* Loading skeleton with retry indicator */}
                    {!imageLoadStatus[index] && !imageErrorStatus[index] && (
                      <div className="relative">
                        <Skeleton className="w-full h-[400px] sm:h-[500px] md:h-[600px] rounded-md sm:rounded-lg" />
                        {(retryCount[index] || 0) > 0 && (
                          <div className="absolute inset-0 flex items-center justify-center bg-background/50 rounded-md sm:rounded-lg">
                            <div className="text-center space-y-2">
                              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin mx-auto"></div>
                              <p className="text-sm text-muted-foreground">
                                Retrying... ({retryCount[index] || 0}/3)
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Error state with retry button */}
                    {imageErrorStatus[index] && (
                      <div className="w-full h-[400px] sm:h-[500px] md:h-[600px] flex flex-col items-center justify-center bg-muted/30 rounded-md sm:rounded-lg p-4">
                        <div className="text-center space-y-4">
                          <div className="text-muted-foreground">
                            <p className="text-lg font-medium">Gambar gagal dimuat</p>
                            <p className="text-sm">Halaman {index + 1}</p>
                            <p className="text-xs mt-2">
                              Percobaan ulang: {retryCount[index] || 0}/3
                            </p>
                          </div>
                          <Button
                            onClick={() => manualRetryImage(index)}
                            variant="outline"
                            size="sm"
                            className="gap-2"
                          >
                            <RotateCw className="h-4 w-4" />
                            Coba lagi
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {/* Actual image */}
                    <img
                      id={`chapter-img-${index}`}
                      src={imageSrc(image.url, index)}
                      alt={image.alt || `Halaman ${index + 1}`}
                      className={cn(
                        "object-contain rounded-md sm:rounded-lg transition-opacity duration-300",
                        fitPage ? "max-h-full max-w-full w-auto h-auto" : "w-full h-auto",
                        imageLoadStatus[index] ? "opacity-100" : "opacity-0 absolute inset-0"
                      )}
                      loading={connectionSpeed === 'slow' ? 'lazy' : 'eager'}
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        if (img.naturalWidth) {
                          const ratio = img.naturalHeight / img.naturalWidth;
                          setPageAspect((prev) => (prev[index] === ratio ? prev : { ...prev, [index]: ratio }));
                        }
                        handleImageLoad(index);
                      }}
                      onError={(e) => {
                        handleImageError(index);
                      }}
                      style={{
                        display: imageLoadStatus[index] || imageErrorStatus[index] ? "block" : "none",
                      }}
                      referrerPolicy="no-referrer"
                    />
                    
                  </div>
                </div>
                );
              })
            ) : (
              <div className="text-center text-muted-foreground bg-muted/30 p-6 sm:p-8 rounded-lg">
                <p>Belum ada gambar untuk chapter ini.</p>
              </div>
            )}
          </div>
          {!isFullScreen && readingMode === "vertical" && (
            <div data-reader-ui className="mx-auto mt-10 max-w-3xl px-4">
              <CommentSection threadKey={chapterThreadKey(chapterSlug)} />
            </div>
          )}
          {!isFullScreen && (
            <>
              <ReaderDock
                visible={isUIVisible}
                prevTo={data.navigation?.prev_chapter ? chapterRoute(data.navigation.prev_chapter) : null}
                nextTo={data.navigation?.next_chapter ? chapterRoute(data.navigation.next_chapter) : null}
                atEnd={atEnd}
                hasChapterList={!!data.navigation?.chapter_list}
                readingMode={readingMode}
                currentPage={currentPage}
                totalPages={totalPages}
                onChapters={() => setShowChapterList(true)}
                onToggleMode={() => setReadingMode((m) => (m === "vertical" ? "horizontal" : "vertical"))}
                onFullscreen={() => setIsFullScreen(true)}
              />
              <ReaderRail visible={isUIVisible} showTop={scrollY > 600} />
              <AnimatePresence>
                {showHint && (
                  <motion.div
                    data-reader-ui
                    className="pointer-events-none fixed inset-x-0 top-24 z-50 flex justify-center px-4"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                  >
                    <p className="rounded-full border border-border bg-card/95 px-4 py-1.5 text-xs text-muted-foreground shadow-lg backdrop-blur-md">
                      {horizontal
                        ? "Ketuk kiri/kanan untuk pindah halaman, tengah untuk kontrol"
                        : "Ketuk halaman untuk menampilkan / menyembunyikan kontrol"}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
          {isFullScreen && (
            <div data-reader-ui className="fixed top-2 sm:top-4 right-2 sm:right-4 z-50">
              <Button
                variant="secondary"
                size="icon"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-border bg-card/90 backdrop-blur-md"
                onClick={() => setIsFullScreen(false)}
                title="Keluar dari layar penuh"
                aria-label="Keluar dari layar penuh"
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

/* ───────────────────────── Kontrol pembaca ───────────────────────── */

const slide = (from: "top" | "bottom" | "right") => ({
  initial: { opacity: 0, ...(from === "right" ? { x: 16 } : { y: from === "top" ? -16 : 16 }) },
  animate: { opacity: 1, x: 0, y: 0, transition: { duration: 0.25, ease: "easeOut" } },
  exit: {
    opacity: 0,
    ...(from === "right" ? { x: 16 } : { y: from === "top" ? -16 : 16 }),
    transition: { duration: 0.18, ease: "easeIn" },
  },
});

/** Bar atas: kembali, judul + chapter, halaman, menu lainnya, dan garis progres. */
const ReaderTopBar = ({
  visible,
  comicTitle,
  chapterLabel,
  currentPage,
  totalPages,
  readPercent,
  loadedPercent,
  onBack,
  onFullscreen,
  onMusic,
  onSettings,
}: {
  visible: boolean;
  comicTitle: string;
  chapterLabel: string;
  currentPage: number;
  totalPages: number;
  readPercent: number;
  loadedPercent: number;
  onBack: () => void;
  onFullscreen: () => void;
  onMusic: () => void;
  onSettings: () => void;
}) => (
  <div data-reader-ui className="fixed inset-x-0 top-0 z-50">
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          {...slide("top")}
          className="border-b border-border/60 bg-gradient-to-b from-background via-background/95 to-background/80 backdrop-blur-md"
        >
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-3 sm:h-[4.5rem] sm:px-5">
            <Button
              variant="ghost"
              size="icon"
              onClick={onBack}
              aria-label="Kembali ke detail komik"
              className="h-10 w-10 shrink-0 rounded-xl bg-muted/60 text-primary hover:bg-muted"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold sm:text-base">{comicTitle || chapterLabel}</p>
              {comicTitle && <p className="truncate text-xs text-muted-foreground sm:text-sm">{chapterLabel}</p>}
            </div>
            {totalPages > 0 && (
              <span className="hidden shrink-0 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium tabular-nums text-muted-foreground sm:inline">
                Hal. <span className="text-foreground">{currentPage}</span> / {totalPages}
              </span>
            )}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Menu lainnya"
                  className="h-10 w-10 shrink-0 rounded-xl bg-muted/60 hover:bg-muted"
                >
                  <MoreVertical className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[200px] rounded-xl">
                <DropdownMenuItem onClick={onFullscreen}>
                  <Maximize2 className="mr-2 h-4 w-4" /> Layar penuh
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onMusic}>
                  <Music className="mr-2 h-4 w-4" /> Musik Lo-Fi
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onSettings}>
                  <Settings className="mr-2 h-4 w-4" /> Pengaturan baca
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/">
                    <Home className="mr-2 h-4 w-4" /> Beranda
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
    {/* Garis progres selalu terlihat: tipis = gambar termuat, tebal = posisi baca. */}
    <div className="relative h-[3px] w-full bg-muted/40">
      <div
        className="absolute inset-y-0 left-0 bg-primary/25 transition-[width] duration-500"
        style={{ width: `${loadedPercent}%` }}
      />
      <div
        className="absolute inset-y-0 left-0 bg-primary shadow-[0_0_8px_hsl(var(--primary))] transition-[width] duration-200"
        style={{ width: `${readPercent}%` }}
      />
    </div>
  </div>
);

/** Cincin progres halaman di tengah dock. */
const PageRing = ({ current, total }: { current: number; total: number }) => {
  const r = 17;
  const c = 2 * Math.PI * r;
  const pct = total ? Math.min(1, current / total) : 0;
  return (
    <div className="relative grid h-12 w-12 shrink-0 place-items-center" title={`Halaman ${current} dari ${total}`}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3" className="stroke-muted" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-primary transition-[stroke-dashoffset] duration-300"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <span className="text-[11px] font-semibold leading-none tabular-nums">
        {current}
        <span className="block text-center text-[9px] font-normal text-muted-foreground">/{total}</span>
      </span>
    </div>
  );
};

const DockAction = ({
  icon: Icon,
  label,
  onClick,
  active,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  active?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "flex min-w-[46px] flex-col items-center gap-1 rounded-2xl px-1 py-1.5 sm:px-2 text-[11px] font-medium transition-colors sm:min-w-[64px] sm:text-xs",
      active ? "text-primary" : "text-foreground/80 hover:bg-muted/60 hover:text-foreground"
    )}
  >
    <Icon className="h-5 w-5" />
    {label}
  </button>
);

/** Dock bawah berbentuk pill: navigasi chapter + aksi baca. */
const ReaderDock = ({
  visible,
  prevTo,
  nextTo,
  atEnd,
  hasChapterList,
  readingMode,
  currentPage,
  totalPages,
  onChapters,
  onToggleMode,
  onFullscreen,
}: {
  visible: boolean;
  prevTo: string | null;
  nextTo: string | null;
  atEnd: boolean;
  hasChapterList: boolean;
  readingMode: "vertical" | "horizontal";
  currentPage: number;
  totalPages: number;
  onChapters: () => void;
  onToggleMode: () => void;
  onFullscreen: () => void;
}) => {
  const toTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const navBtn = "grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors";
  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          data-reader-ui
          {...slide("bottom")}
          className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-3"
        >
          <div className="flex items-center gap-1 rounded-full border border-border bg-card/90 p-1.5 shadow-2xl shadow-black/40 backdrop-blur-xl">
            {prevTo ? (
              <Link to={prevTo} onClick={toTop} aria-label="Chapter sebelumnya" className={cn(navBtn, "hover:bg-muted")}>
                <ChevronLeft className="h-5 w-5" />
              </Link>
            ) : (
              <span aria-hidden className={cn(navBtn, "text-muted-foreground/40")}>
                <ChevronLeft className="h-5 w-5" />
              </span>
            )}
            <span className="mx-0.5 h-8 w-px bg-border" />
            {hasChapterList && <DockAction icon={List} label="Chapter" onClick={onChapters} />}
            <DockAction
              icon={readingMode === "vertical" ? Rows3 : Columns3}
              label={readingMode === "vertical" ? "Vertikal" : "Horizontal"}
              onClick={onToggleMode}
            />
            {totalPages > 0 && (
              <div className="hidden px-0.5 min-[370px]:block">
                <PageRing current={currentPage} total={totalPages} />
              </div>
            )}
            <DockAction icon={Maximize2} label="Penuh" onClick={onFullscreen} />
            <span className="mx-0.5 h-8 w-px bg-border" />
            {nextTo ? (
              <Link
                to={nextTo}
                onClick={toTop}
                aria-label="Chapter berikutnya"
                className={cn(
                  "flex h-11 shrink-0 items-center justify-center gap-1 rounded-full bg-primary text-primary-foreground transition-all duration-300 hover:bg-primary/90",
                  atEnd ? "px-4 shadow-[0_0_18px_hsl(var(--primary)/0.55)]" : "w-11"
                )}
              >
                {atEnd && <span className="whitespace-nowrap text-xs font-semibold">Lanjut</span>}
                <ChevronRight className="h-5 w-5" />
              </Link>
            ) : (
              <span aria-hidden className={cn(navBtn, "text-muted-foreground/40")}>
                <ChevronRight className="h-5 w-5" />
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** Tombol melayang di kanan: beranda + kembali ke atas. */
const ReaderRail = ({ visible, showTop }: { visible: boolean; showTop: boolean }) => {
  const btn =
    "grid h-12 w-12 place-items-center rounded-full border border-border bg-card/90 text-foreground shadow-xl shadow-black/30 backdrop-blur-xl transition-colors hover:text-primary";
  return (
    <AnimatePresence initial={false}>
      {visible && (
        // Posisi di wrapper statis: transform framer-motion menimpa kelas translate Tailwind.
        <div data-reader-ui className="fixed bottom-24 right-3 z-50 sm:bottom-auto sm:right-5 sm:top-1/2 sm:-translate-y-1/2">
        <motion.div {...slide("right")} className="flex flex-col gap-3">
          <Link to="/" aria-label="Beranda" className={btn}>
            <Home className="h-5 w-5" />
          </Link>
          {showTop && (
            <button
              type="button"
              aria-label="Kembali ke atas"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className={btn}
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          )}
        </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ReadChapter;