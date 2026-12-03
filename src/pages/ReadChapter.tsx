import { useState, useEffect, useRef } from "react";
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
  Search
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useHotkeys } from "react-hotkeys-hook";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getBookmark, updateProgress, extractChapterNumber, isBookmarked, addBookmark } from "@/utils/bookmarkUtils";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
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
  
  // State untuk UI visibility
  const [isUIVisible, setIsUIVisible] = useState(false); // Start with hidden UI
  const [lastInteractionTime, setLastInteractionTime] = useState(Date.now());
  const idleTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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
    
    // Show hint for first-time users
    const hasSeenHint = localStorage.getItem('readingModeHintSeen');
    if (!hasSeenHint) {
      // Show UI briefly to indicate it's hidden
      setIsUIVisible(true);
      setTimeout(() => {
        setIsUIVisible(false);
        localStorage.setItem('readingModeHintSeen', 'true');
      }, 2000);
    }
  }, [chapterUrl]);

  // Auto-hide UI after idle
  useEffect(() => {
    const showUI = () => {
      setLastInteractionTime(Date.now());
      setIsUIVisible(true);
      
      // Clear existing timeout
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current);
      }
      
      // Set new timeout to hide UI after 3 seconds of inactivity
      idleTimeoutRef.current = setTimeout(() => {
        setIsUIVisible(false);
      }, 3000);
    };

    // Handle scroll events - only reset timer, don't show UI
    const handleScroll = () => {
      // Clear existing timeout
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current);
      }
      
      // Set new timeout to hide UI after 3 seconds of inactivity
      idleTimeoutRef.current = setTimeout(() => {
        setIsUIVisible(false);
      }, 3000);
    };

    // Handle double tap for UI toggle
    let lastTapTime = 0;
    let tapTimeout: NodeJS.Timeout | null = null;
    
    const handleTap = (event: MouseEvent | TouchEvent) => {
      const currentTime = Date.now();
      
      // Check if this is a double tap (within 300ms)
      if (currentTime - lastTapTime < 300) {
        // This is a double tap - show UI
        if (tapTimeout) {
          clearTimeout(tapTimeout);
          tapTimeout = null;
        }
        showUI();
        lastTapTime = currentTime;
        return;
      }
      
      lastTapTime = currentTime;
      
      // Set a timeout to handle single tap if no second tap occurs
      tapTimeout = setTimeout(() => {
        // Single tap now does nothing - only double tap shows UI
        tapTimeout = null;
      }, 300);
    };

    // Add event listeners
    window.addEventListener('scroll', handleScroll);
    document.addEventListener('click', handleTap);
    document.addEventListener('touchstart', handleTap);

    // Cleanup
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('click', handleTap);
      document.removeEventListener('touchstart', handleTap);
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current);
      }
      if (tapTimeout) {
        clearTimeout(tapTimeout);
      }
    };
  }, []);

  // Update progress when chapter loads
  useEffect(() => {
    if (data?.title && comicData?.title) {
      const comicSlug = comicSlugFromUrl(data.navigation?.chapter_list || "");
      if (comicSlug) {
        // Normalize slug for consistent bookmark ID
        const normalizedSlug = comicSlug.trim().toLowerCase();
        
        // Check if bookmark exists, if not create it
        if (!isBookmarked(normalizedSlug)) {
          const bookmark = {
            id: normalizedSlug,
            title: comicData.title,
            type: "komik" as const,
            lastProgress: 0,
            category: "Sedang Dibaca" as const,
            imageUrl: comicData.image_url,
          };
          addBookmark(bookmark);
        }
        
        // Update progress
        const chapterNumber = extractChapterNumber(data.title);
        updateProgress(normalizedSlug, chapterNumber);
      }
    }
  }, [data?.title, comicData?.title]);

  // ── Progres baca (sama dengan aplikasi: comic_reading_progress) ──
  const progressComicId = data?.navigation?.chapter_list ? normalizeComicSlug(data.navigation.chapter_list) : "";
  const progressChapterId = data?.title ? normalizeChapterNum(chapterNumberOf(data.title, chapterUrl)) : "";
  const totalPages = data?.images?.length ?? 0;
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
        if (!resumeDoneRef.current) return;
        const visible = entries.filter((e) => e.isIntersecting);
        if (!visible.length) return;
        const page = Math.max(...visible.map((e) => Number((e.target as HTMLElement).dataset.page) || 1));
        currentPageRef.current = page;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => persistReadProgress.current(), 1500);
      },
      // Garis tengah layar: halaman komik bisa jauh lebih tinggi dari viewport,
      // jadi threshold berbasis rasio tidak pernah tercapai.
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 }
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

  useHotkeys("left", () => {
    if (data?.navigation?.prev_chapter) {
      navigate(chapterRoute(data.navigation.prev_chapter));
    }
  }, [data?.navigation?.prev_chapter]);

  useHotkeys("right", () => {
    if (data?.navigation?.next_chapter) {
      navigate(chapterRoute(data.navigation.next_chapter));
    }
  }, [data?.navigation?.next_chapter]);

  useHotkeys("esc", () => {
    if (data?.navigation?.chapter_list) {
      navigate(comicPath(data.navigation.chapter_list));
    }
  }, [data?.navigation?.chapter_list]);

  useHotkeys("f", () => {
    setIsFullScreen((prev) => !prev);
  });

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollProgress = (scrollTop / docHeight) * 100;
      setScrollProgress(scrollProgress);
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
              <p className="mt-4 text-lg font-medium">Loading chapter...</p>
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
              <h2 className="text-xl sm:text-2xl font-bold text-red-500 mb-4">Error Loading Chapter</h2>
              <p className="mb-6 text-muted-foreground">
                {error.message || "Failed to load chapter images."}
              </p>
              <Button onClick={() => refetch()} className="inline-flex items-center">
                <RotateCw className="h-4 w-4 mr-2" />
                Try Again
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

  const filteredChapters = comicData?.chapters?.filter((chapter) =>
    chapter.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {!isFullScreen && (
        <div className="fixed top-0 left-0 right-0 z-40 bg-background/80 backdrop-blur-sm py-1">
          <div className="container mx-auto px-4 sm:px-6">
            <div className="w-full bg-muted rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${scrollProgress}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}
      <main className={`flex-1 ${!isFullScreen ? "pt-16 sm:pt-20 md:pt-24" : "pt-0"} relative`}>
        {showSettings && (
          <div
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 sm:p-6"
            onClick={() => setShowSettings(false)}
          >
            <div
              className="bg-background rounded-lg shadow-lg p-4 sm:p-6 max-w-sm sm:max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base sm:text-lg font-semibold">Reading Settings</h3>
                <Button variant="ghost" size="icon" onClick={() => setShowSettings(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-sm font-medium">Reading Direction</p>
                  <div className="flex gap-2">
                    <Button
                      variant={readingMode === "vertical" ? "default" : "outline"}
                      onClick={() => setReadingMode("vertical")}
                      className="flex-1 text-sm"
                    >
                      Vertical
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
                  <p className="mb-2 text-sm font-medium">Keyboard Shortcuts</p>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>← Left Arrow: Previous Chapter</p>
                    <p>→ Right Arrow: Next Chapter</p>
                    <p>ESC: Return to Chapter List</p>
                    <p>F: Toggle Full Screen</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {showChapterList && comicData && (
          <div
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 sm:p-6"
            onClick={() => setShowChapterList(false)}
          >
            <div
              className="bg-background rounded-lg shadow-lg p-4 sm:p-6 max-w-sm sm:max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center">
                  <Book className="h-5 w-5 mr-2" />
                  <h3 className="text-base sm:text-lg font-semibold">Chapters</h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setShowChapterList(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="mb-4">
                <input
                  type="text"
                  placeholder="Search chapters..."
                  className="w-full p-2 border border-muted rounded-md"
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
        {!allImagesLoaded && data.images && data.images.length > 0 && !isFullScreen && (
          <div className="fixed top-0 left-0 right-0 z-40 bg-background/80 backdrop-blur-sm py-1">
            <div className="container mx-auto px-4 sm:px-6">
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${calculateProgress()}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}
        <div className={`container mx-auto px-2 sm:px-4 md:px-6 ${isFullScreen ? "max-w-full px-0" : "py-4 sm:py-6 md:py-8"}`}>
          {!isFullScreen && (
            <AnimatePresence>
              {isUIVisible && (
                <motion.div
                  className={`flex flex-wrap justify-between items-center mb-4 sm:mb-6 sticky top-0 bg-background/95 backdrop-blur-sm z-30 py-2 sm:py-3 gap-2 px-2 sm:px-4 rounded-lg shadow-sm`}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.3, ease: "easeOut" }
                  }}
                  exit={{
                    opacity: 0,
                    y: -10,
                    transition: { duration: 0.2, ease: "easeIn" }
                  }}
                >
              <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
                <h1 className="text-lg sm:text-xl md:text-2xl font-bold truncate max-w-[120px] sm:max-w-[200px] md:max-w-[300px]">
                  {data.title}
                </h1>
              </div>
              <div className="flex gap-1 sm:gap-2 items-center flex-wrap flex-grow justify-end">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 sm:h-8 sm:w-8"
                  onClick={() => setIsFullScreen(true)}
                  title="Enter Full Screen"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 sm:h-8 sm:w-8"
                  onClick={openLoFiPlaylist}
                  title="Play Lo-Fi Music"
                >
                  <Music className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 sm:h-8 sm:w-8"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  title="Scroll to Top"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 sm:h-8 sm:w-8"
                  onClick={() => setShowSettings(true)}
                  title="Settings"
                >
                  <Settings className="h-4 w-4" />
                </Button>
                {data.navigation?.prev_chapter && (
                  <Link
                    to={chapterRoute(data.navigation.prev_chapter)}
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  >
                    <Button variant="outline" size="sm" className="h-7 sm:h-8 text-xs">
                      <ChevronLeft className="h-4 w-4 sm:mr-1" />
                      <span className="hidden sm:inline">Previous</span>
                    </Button>
                  </Link>
                )}
                {data.navigation?.chapter_list && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 sm:h-8 text-xs"
                    onClick={() => setShowChapterList(true)}
                  >
                    <List className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Chapters</span>
                  </Button>
                )}
                {data.navigation?.next_chapter && (
                  <Link
                    to={chapterRoute(data.navigation.next_chapter)}
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  >
                    <Button variant="default" size="sm" className="h-7 sm:h-8 text-xs">
                      <span className="hidden sm:inline">Next</span>
                      <ChevronRight className="h-4 w-4 sm:ml-1" />
                    </Button>
                  </Link>
                )}
                <Link to="/">
                  <Button variant="outline" size="sm" className="h-7 sm:h-8 text-xs">
                    <Home className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Home</span>
                  </Button>
                </Link>
              </div>
              {/* Show hint for first-time users */}
              {!localStorage.getItem('readingModeHintSeen') && (
                <motion.div
                  className="absolute -bottom-8 left-0 right-0 text-center"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  transition={{ duration: 0.3, delay: 0.5 }}
                >
                  <p className="text-xs text-muted-foreground bg-background/80 backdrop-blur-sm rounded-full px-3 py-1 inline-block shadow-sm">
                    Double-click: Show/Hide UI
                  </p>
                </motion.div>
              )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
          
          {/* Chapter Search Bar */}
          {showChapterSearch && !isFullScreen && (
            <div className="mb-4 sm:mb-6 bg-muted/30 p-3 sm:p-4 rounded-lg">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search chapters..."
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
                      No chapters found matching "{searchQuery}"
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          
          <div className={`${readingMode === "horizontal" ? "flex overflow-x-auto snap-x snap-mandatory gap-2 sm:gap-4 pb-4 sm:pb-6" : "space-y-2 sm:space-y-4"}`}>
            {data.images && data.images.length > 0 ? (
              data.images.map((image, index) => (
                <div
                  key={index}
                  data-page={index + 1}
                  className={`flex justify-center ${readingMode === "horizontal" ? "snap-center min-w-full flex-shrink-0" : ""}`}
                >
                  <div className="relative w-full max-w-[800px] group">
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
                            <p className="text-lg font-medium">Failed to load image</p>
                            <p className="text-sm">Page {index + 1}</p>
                            <p className="text-xs mt-2">
                              Retry attempts: {retryCount[index] || 0}/3
                            </p>
                          </div>
                          <Button
                            onClick={() => manualRetryImage(index)}
                            variant="outline"
                            size="sm"
                            className="gap-2"
                          >
                            <RotateCw className="h-4 w-4" />
                            Retry
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {/* Actual image */}
                    <img
                      id={`chapter-img-${index}`}
                      src={imageSrc(image.url, index)}
                      alt={image.alt || `Page ${index + 1}`}
                      className={`w-full h-auto object-contain rounded-md sm:rounded-lg transition-opacity duration-300 ${
                        imageLoadStatus[index] ? "opacity-100" : "opacity-0 absolute inset-0"
                      }`}
                      loading={connectionSpeed === 'slow' ? 'lazy' : 'eager'}
                      onLoad={() => {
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
              ))
            ) : (
              <div className="text-center text-muted-foreground bg-muted/30 p-6 sm:p-8 rounded-lg">
                <p>No images available for this chapter.</p>
              </div>
            )}
          </div>
          {!isFullScreen && (
            <AnimatePresence>
              {isUIVisible && (
                <motion.div
                  className={`fixed bottom-2 sm:bottom-4 left-2 right-2 sm:left-4 sm:right-4 bg-background/95 backdrop-blur-sm z-50 py-2 sm:py-3 px-3 sm:px-4 rounded-lg shadow-lg`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.3, ease: "easeOut" }
                  }}
                  exit={{
                    opacity: 0,
                    y: 10,
                    transition: { duration: 0.2, ease: "easeIn" }
                  }}
                >
              <div className="flex justify-between items-center max-w-4xl mx-auto">
                <div>
                  {data.navigation?.prev_chapter ? (
                    <Link
                      to={chapterRoute(data.navigation.prev_chapter)}
                      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    >
                      <Button variant="outline" size="sm" className="h-8 sm:h-9 text-xs sm:text-sm">
                        <ChevronLeft className="h-4 w-4 mr-1" />
                        <span className="hidden sm:inline">Previous</span>
                      </Button>
                    </Link>
                  ) : (
                    <div className="w-16 sm:w-20"></div>
                  )}
                </div>
                <div className="flex gap-1 sm:gap-2">
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 sm:h-9 sm:w-9"
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    title="Scroll to Top"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 sm:h-9 sm:w-9"
                    onClick={() => setIsFullScreen(true)}
                    title="Enter Full Screen"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 sm:h-9 sm:w-9"
                    onClick={openLoFiPlaylist}
                    title="Play Lo-Fi Music"
                  >
                    <Music className="h-4 w-4" />
                  </Button>
                  {data.navigation?.chapter_list && (
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-8 w-8 sm:h-9 sm:w-9"
                      title="Chapter List"
                      onClick={() => setShowChapterList(true)}
                    >
                      <Menu className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 sm:h-9 sm:w-9"
                    onClick={() => setShowSettings(true)}
                    title="Settings"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </div>
                <div>
                  {data.navigation?.next_chapter ? (
                    <Link
                      to={chapterRoute(data.navigation.next_chapter)}
                      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    >
                      <Button variant="default" size="sm" className="h-8 sm:h-9 text-xs sm:text-sm">
                        <span className="hidden sm:inline">Next</span>
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </Link>
                  ) : (
                    <div className="w-16 sm:w-20"></div>
                  )}
                </div>
              </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
          {isFullScreen && (
            <div className="fixed top-2 sm:top-4 right-2 sm:right-4 z-50">
              <Button
                variant="secondary"
                size="icon"
                className="h-8 w-8 sm:h-10 sm:w-10 bg-background/95 backdrop-blur-sm"
                onClick={() => setIsFullScreen(false)}
                title="Exit Full Screen"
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

export default ReadChapter;