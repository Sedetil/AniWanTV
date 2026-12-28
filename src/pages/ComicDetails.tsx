import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "react-router-dom";
import { fetchComicDetails } from "@/api/animeApi";
import Header from "@/components/Header";
import GenreBadges from "@/components/GenreBadges";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { m as motion } from "framer-motion";
import { BookOpen, ChevronRight, Calendar, Star, User, Book, Info, Search, TrendingUp, Bookmark as BookmarkIcon, BookmarkCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RatingBadge, ReviewsPanel } from "@/components/community/Reviews";
import { reviewContentId } from "@/api/community";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractChapterNumber } from "@/utils/bookmarkUtils";
import {
  bookmarkErrorMessage,
  recordBookmarkProgress,
  removeBookmark,
  saveBookmark,
  setBookmarkCategory,
  useBookmark,
} from "@/services/bookmarks";
import BookmarkAccountGate from "@/components/BookmarkAccountGate";
import { Bookmark as BookmarkType } from "@/types/bookmark";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import ListControls from "@/components/ListControls";
import { useListPrefs } from "@/hooks/useListPrefs";
import { useHistoryState } from "@/hooks/useScrollMemory";
import { COMIC_FLAGS, known, type ComicListInfo } from "@/lib/comicInfo";
import { chapterPath, comicApiUrl, comicPath, isShinigami, providerOf } from "@/lib/comicRoutes";
import { extractChapterNumber as chapterNumberOf, getComicChapterProgress, normalizeChapterNum, normalizeComicSlug } from "@/services/comicProgress";

const COMIC_CATEGORIES: BookmarkType["category"][] = ["Ingin Dibaca", "Sedang Dibaca", "Favorit", "Selesai"];

const ComicDetails = () => {
  const location = useLocation();
  const listInfo = (location.state ?? {}) as ComicListInfo;
  const comicSlug = decodeURIComponent(location.pathname.replace("/comic/", ""));
  // Path relatif: backend melengkapi domain sumber komik (lihat comic-validator.ts),
  // jadi web tidak perlu tahu domain komikindo yang sedang aktif.
  const comicUrl = comicApiUrl(comicSlug);
  // Identitas progres baca, sama dengan aplikasi (_getComicSlug → normalizeComicSlug).
  const providerId = providerOf(comicSlug);
  const progressComicId = normalizeComicSlug(isShinigami(comicSlug) ? comicSlug : `/komik/${comicSlug}/`);
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const { layout, newestFirst, update: updateListPrefs } = useListPrefs("comic");
  const [detailTab, setDetailTab] = useHistoryState("tab", "synopsis");
  const [selectedCategory, setSelectedCategory] = useState<BookmarkType["category"]>("Ingin Dibaca");
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  // Normalize slug for consistent bookmark ID
  const normalizedSlug = comicSlug.trim().toLowerCase();
  // ID ulasan: slug komik (bagian terakhir path), sama untuk web & aplikasi.
  const reviewId = reviewContentId(normalizedSlug);
  const bookmarkData = useBookmark(normalizedSlug);

  const { data, isLoading, error } = useQuery({
    queryKey: ["comicDetails", comicUrl],
    queryFn: () => fetchComicDetails(comicUrl),
    enabled: !!comicUrl,
  });

  const { data: chapterProgress } = useQuery({
    queryKey: ["comicProgress", user?.uid ?? "guest", providerId, progressComicId],
    queryFn: () => getComicChapterProgress(providerId, progressComicId),
    enabled: !!progressComicId,
    staleTime: 0,
  });

  // Kategori terpilih mengikuti bookmark akun (termuat setelah login).
  const savedCategory = bookmarkData?.category;
  useEffect(() => {
    setSelectedCategory(savedCategory ?? "Ingin Dibaca");
  }, [normalizedSlug, savedCategory]);

  const runBookmark = async (action: () => Promise<unknown>, success: string) => {
    setBookmarkBusy(true);
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(bookmarkErrorMessage(error));
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleAddBookmark = () => {
    if (!data || !normalizedSlug) return;
    return runBookmark(
      () =>
        saveBookmark({
          id: normalizedSlug,
          title: data.title,
          type: "komik",
          category: selectedCategory,
          imageUrl: data.image_url,
        }),
      "Ditambahkan ke bookmark"
    );
  };

  const handleRemoveBookmark = () =>
    normalizedSlug && runBookmark(() => removeBookmark(normalizedSlug), "Dihapus dari bookmark");

  const handleUpdateCategory = (category: BookmarkType["category"]) =>
    normalizedSlug && runBookmark(() => setBookmarkCategory(normalizedSlug, category), `Dipindah ke "${category}"`);

  const handleChapterClick = (chapter: { title: string }) => {
    // Hanya bookmark yang sudah disimpan user yang diperbarui; riwayat ada di "Lanjutkan".
    if (normalizedSlug) recordBookmarkProgress(normalizedSlug, extractChapterNumber(chapter.title));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 pt-16 md:pt-20 lg:pt-24">
          <div className="container mx-auto px-4 py-6 md:py-8">
            <div className="flex flex-col lg:flex-row gap-6 md:gap-8">
              <Skeleton className="w-full h-[350px] md:h-[400px] lg:h-[450px] lg:w-[300px] rounded-xl" />
              <div className="flex-1 space-y-4">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-6 w-16" />
                  ))}
                </div>
                <Skeleton className="h-32 w-full" />
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 pt-16 md:pt-20 lg:pt-24">
          <div className="container mx-auto px-4 py-8">
            <div className="text-center p-8 rounded-lg bg-red-50 dark:bg-red-900/20">
              <h2 className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400">Komik tidak bisa dimuat</h2>
              <p className="mt-2">{error.message || "Periksa koneksi lalu coba lagi."}</p>
              <Link to="/" className="mt-4 inline-block px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors">
                Kembali ke beranda
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!data) return null;

  const progressOf = (chapter: { title: string; url: string }) =>
    chapterProgress?.[normalizeChapterNum(chapterNumberOf(chapter.title, chapter.url))];

  // Sumbernya mengurutkan dari chapter terbaru.
  const foundChapters = (data.chapters ?? []).filter((chapter) =>
    chapter.title.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const shownChapters = newestFirst ? foundChapters : foundChapters.reverse();

  // Determine the latest chapter for highlighting
  const latestChapter = data.chapters && data.chapters.length > 0 ? data.chapters[0] : null;

  // Komik yang sudah tamat tidak punya chapter baru.
  const hasNewChapter = Boolean(latestChapter) && !/tamat|completed|finished|\bend\b/i.test(data.status ?? "");

  // Tombol utama: lanjut dari chapter yang terakhir dibaca (atau berikutnya bila sudah selesai), selain itu chapter pertama.
  const allChapters = data.chapters ?? [];
  let lastReadIndex = -1;
  let lastReadAt = "";
  allChapters.forEach((chapter, index) => {
    const progress = progressOf(chapter);
    if (progress && progress.lastReadAt > lastReadAt) {
      lastReadAt = progress.lastReadAt;
      lastReadIndex = index;
    }
  });
  const lastRead = allChapters[lastReadIndex];
  const resumeChapter = lastRead && progressOf(lastRead)?.isCompleted ? allChapters[lastReadIndex - 1] ?? lastRead : lastRead;
  const startChapter = resumeChapter ?? allChapters[allChapters.length - 1];

  const statusClass =
    data.status?.toLowerCase() === "ongoing"
      ? "bg-green-500 hover:bg-green-600"
      : data.status?.toLowerCase() === "completed"
        ? "bg-blue-500 hover:bg-blue-600"
        : "bg-amber-500 hover:bg-amber-600";

  // Judul + tombol utama. HP: di samping/bawah cover; desktop: di atas tab.
  const heading = (
    <>
      <h1 className="text-2xl md:text-4xl font-bold mb-2 text-foreground [overflow-wrap:anywhere]">{data.title}</h1>
      {reviewId && <RatingBadge type="komik" id={reviewId} onClick={() => setDetailTab("reviews")} />}
    </>
  );
  const startButton = startChapter && (
    <Button asChild size="lg" className="w-full gap-3 px-8 text-base lg:w-auto">
      <Link to={chapterPath(startChapter.url)} onClick={() => handleChapterClick(startChapter)}>
        <BookOpen className="h-5 w-5" />
        {resumeChapter ? `Lanjut baca ${resumeChapter.title}` : "Mulai baca"}
      </Link>
    </Button>
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      {/* Hero Banner Background with Blurred Comic Cover */}
      <div className="absolute top-0 left-0 w-full h-64 md:h-96 z-0 overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center blur-xl opacity-20"
          style={{ backgroundImage: `url(${data.image_url})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/70 to-background" />
      </div>

      <main className="flex-1 pt-16 md:pt-20 lg:pt-24 relative z-10">
        <div className="container mx-auto px-4 py-6 md:py-8">
          <PageBreadcrumb comic title={data.title} className="mb-6" />

          <div className="flex flex-col lg:flex-row gap-8 md:gap-10">
            {/* Comic Cover and Quick Info */}
            <div className="w-full lg:w-[300px] flex flex-col">
              {/* HP: cover kecil di samping judul supaya tombol baca terlihat tanpa menggulir. */}
              <div className="flex items-center gap-4 lg:block">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="relative aspect-[2/3] w-28 shrink-0 md:w-40 lg:w-[300px] overflow-hidden rounded-2xl shadow-lg group"
              >
                <img
                  src={data.image_url}
                  alt={data.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
                {/* <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center p-4">
                  <Button variant="secondary" className="w-full gap-2">
                    <Heart className="h-4 w-4" /> Add to Favorites
                  </Button>
                </div> */}

                {data.status && (
                  <div className="absolute top-3 right-3 hidden lg:block">
                    <Badge className={`px-3 py-1 text-xs font-medium ${statusClass}`}>
                      {data.status}
                    </Badge>
                  </div>
                )}

                {known(data.rating) && (
                  <div className="absolute top-3 left-3 hidden lg:block">
                    <Badge variant="secondary" className="flex items-center gap-1 px-2 py-1 backdrop-blur-md bg-black/50 text-white border-0">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      <span>{data.rating}</span>
                    </Badge>
                  </div>
                )}
              </motion.div>
                <div className="min-w-0 flex-1 lg:hidden">
                  {heading}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {known(data.rating) && (
                      <span className="flex items-center gap-1 text-sm font-medium">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {data.rating}
                      </span>
                    )}
                    {data.status && <Badge className={`px-3 py-1 text-xs font-medium ${statusClass}`}>{data.status}</Badge>}
                  </div>
                </div>
              </div>
              {startButton && <div className="mt-6 lg:hidden">{startButton}</div>}

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="mt-6 space-y-4"
              >
                <Card className="border border-muted/40 shadow-sm overflow-hidden">
                  <CardContent className="p-0">
                    <div className="grid grid-cols-1 divide-y divide-border">
                      {known(data.author) && (
                        <div className="flex items-center p-3 gap-3">
                          <User className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Penulis</span>
                            <span className="text-sm font-medium">{data.author}</span>
                          </div>
                        </div>
                      )}

                      {known(data.illustrator) && (
                        <div className="flex items-center p-3 gap-3">
                          <User className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Ilustrator</span>
                            <span className="text-sm font-medium">{data.illustrator}</span>
                          </div>
                        </div>
                      )}

                      {known(data.type) && (
                        <div className="flex items-center p-3 gap-3">
                          <Book className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Tipe</span>
                            <span className="flex items-center gap-1.5 text-sm font-medium">
                              {COMIC_FLAGS[data.type] && (
                                <img src={COMIC_FLAGS[data.type]} alt="" className="h-3 w-4 object-cover" />
                              )}
                              {data.type}
                              {listInfo.colored && " · Berwarna"}
                            </span>
                          </div>
                        </div>
                      )}

                      {(listInfo.rank || listInfo.hot) && (
                        <div className="flex items-center p-3 gap-3">
                          <TrendingUp className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Popularitas</span>
                            <span className="text-sm font-medium">
                              {listInfo.rank ? `#${listInfo.rank} di Komik Terpopuler` : "Sedang ramai"}
                            </span>
                          </div>
                        </div>
                      )}

                      {known(data.demographic) && (
                        <div className="flex items-center p-3 gap-3">
                          <Info className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Demografi</span>
                            <span className="text-sm font-medium">{data.demographic}</span>
                          </div>
                        </div>
                      )}

                      {data.age_rating && (
                        <div className="flex items-center p-3 gap-3">
                          <Info className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Batas Usia</span>
                            <span className="text-sm font-medium">{data.age_rating}</span>
                          </div>
                        </div>
                      )}

                      {data.release_year && (
                        <div className="flex items-center p-3 gap-3">
                          <Calendar className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Tahun Rilis</span>
                            <span className="text-sm font-medium">{data.release_year}</span>
                          </div>
                        </div>
                      )}

                      {known(data.last_updated) && (
                        <div className="flex items-center p-3 gap-3">
                          <Calendar className="h-4 w-4 text-primary" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Terakhir Diperbarui</span>
                            <span className="text-sm font-medium">{data.last_updated}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Bookmark Section */}
                <Card className="border border-muted/40 shadow-sm overflow-hidden">
                  <CardContent className="p-4">
                    <BookmarkAccountGate from={location.pathname}>
                    {bookmarkData ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <BookmarkCheck className="h-5 w-5 text-primary" />
                            <span className="text-sm font-medium">Di-bookmark</span>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRemoveBookmark}
                            disabled={bookmarkBusy}
                            className="text-destructive hover:bg-destructive/10"
                          >
                            Hapus
                          </Button>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">Kategori:</span>
                          <Select
                            value={selectedCategory}
                            onValueChange={(value) => handleUpdateCategory(value as BookmarkType["category"])}
                          >
                            <SelectTrigger className="h-8 text-xs w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {COMIC_CATEGORIES.map((c) => (
                                <SelectItem key={c} value={c}>{c}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        
                        {bookmarkData.lastProgress > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Terakhir dibaca: Chapter {bookmarkData.lastProgress}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">Kategori:</span>
                          <Select
                            value={selectedCategory}
                            onValueChange={(value) => setSelectedCategory(value as BookmarkType["category"])}
                          >
                            <SelectTrigger className="h-8 text-xs w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {COMIC_CATEGORIES.map((c) => (
                                <SelectItem key={c} value={c}>{c}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          variant="outline"
                          className="w-full gap-2"
                          onClick={handleAddBookmark}
                          disabled={bookmarkBusy}
                        >
                          <BookmarkIcon className="h-4 w-4" />
                          Tambah ke bookmark
                        </Button>
                      </div>
                    )}
                    </BookmarkAccountGate>
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* Comic Details */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="flex-1"
            >
              <div className="mb-5 hidden space-y-4 lg:block">
                <div>{heading}</div>
                {startButton}
              </div>

              {data.alternative_titles?.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-muted-foreground">Judul lain:</h3>
                  <p className="text-sm italic">
                    {data.alternative_titles.join(" • ")}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2 mb-6">
                <GenreBadges
                  kind="comic"
                  names={[...new Set([...(data.genres ?? []), ...(data.themes ?? [])])]}
                  variant="outline"
                  className="text-xs px-3 py-1 bg-primary/5 hover:bg-primary/10 transition-colors"
                />
              </div>

              <Tabs value={detailTab} onValueChange={setDetailTab} className="w-full mb-6">
                <TabsList className="grid grid-cols-3 mb-4">
                  <TabsTrigger value="synopsis">Sinopsis</TabsTrigger>
                  <TabsTrigger value="chapters">
                    Chapter
                    {hasNewChapter && (
                      <span className="ml-2">
                        <Badge variant="default" className="h-5 px-1.5 text-[10px]">Baru</Badge>
                      </span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="reviews">Ulasan</TabsTrigger>
                </TabsList>

                <TabsContent value="reviews" className="mt-0">
                  {reviewId ? (
                    <ReviewsPanel type="komik" id={reviewId} title={data.title} imageUrl={data.image_url || null} />
                  ) : (
                    <p className="text-sm text-muted-foreground">Ulasan belum tersedia untuk komik ini.</p>
                  )}
                </TabsContent>

                <TabsContent value="synopsis" className="mt-0">
                  <Card className="border border-muted/40 bg-card/50 backdrop-blur-sm shadow-sm">
                    <CardContent className="p-4 md:p-6">
                      <h3 className="text-lg font-semibold mb-3">Sinopsis</h3>
                      <p className="text-sm md:text-base text-muted-foreground whitespace-pre-line leading-relaxed">
                        {data.synopsis || 'Sinopsis belum tersedia'}
                      </p>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="chapters" className="mt-0">
                  <Card className="border border-muted/40 bg-card/50 backdrop-blur-sm shadow-sm overflow-hidden">
                    <CardContent className="p-0">
                      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <h3 className="font-semibold flex items-center">
                          <Book className="h-5 w-5 mr-2 text-primary" />
                          Daftar Chapter
                        </h3>
                        <div className="flex items-center gap-3">
                          <div className="hidden sm:block shrink-0 text-sm text-muted-foreground">
                            {data.chapters?.length || 0} chapter
                          </div>
                          <div className="relative w-full sm:w-auto">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Cari chapter..."
                              className="pl-10 pr-4 py-2 w-full sm:w-64 text-sm border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                            />
                          </div>
                          <ListControls layout={layout} newestFirst={newestFirst} onChange={updateListPrefs} />
                        </div>
                      </div>

                      <ScrollArea className="h-[400px] md:h-[500px]">
                        <div className={layout === "grid"
                          ? "grid grid-cols-4 sm:grid-cols-6 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8 gap-2 p-3"
                          : "divide-y divide-border"}>
                          {shownChapters.map((chapter) => {
                            // Check if this is the latest chapter
                            const isLatest = chapter === latestChapter;
                            const progress = progressOf(chapter);

                            if (layout === "grid") {
                              return (
                                <Link
                                  key={chapter.url}
                                  to={chapterPath(chapter.url)}
                                  onClick={() => {
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                    handleChapterClick(chapter);
                                  }}
                                  title={[chapter.title, chapter.update_time].filter(Boolean).join(" · ")}
                                  aria-label={`${chapter.title}${progress?.isCompleted ? ", selesai" : ""}`}
                                  className={`relative flex h-12 items-center justify-center overflow-hidden rounded-md border px-1 text-sm font-semibold transition-colors hover:border-primary/60 hover:bg-primary/10 ${
                                    progress?.isCompleted
                                      ? "border-green-500/50 bg-green-500/10 text-green-500"
                                      : isLatest ? "border-primary text-primary" : "border-border bg-card"
                                  }`}
                                >
                                  <span className="truncate">{chapter.title.replace(/^chapter\s+/i, "")}</span>
                                  {progress && !progress.isCompleted && (
                                    <span
                                      className="absolute bottom-0 left-0 h-1 bg-primary"
                                      style={{ width: `${Math.round(progress.progressPercentage)}%` }}
                                    />
                                  )}
                                </Link>
                              );
                            }

                            return (
                              <Link
                                key={chapter.url}
                                to={chapterPath(chapter.url)}
                                onClick={() => {
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                  handleChapterClick(chapter);
                                }}
                              >
                                <div className={`p-3 md:p-4 flex justify-between items-center hover:bg-accent/50 transition-colors ${
                                  isLatest ? "bg-primary/5" : ""
                                }`}>
                                  <div className="flex items-center gap-3">
                                    {isLatest && hasNewChapter && (
                                      <Badge variant="default" className="h-6 px-2">Baru</Badge>
                                    )}
                                    <h4 className="font-medium text-sm md:text-base line-clamp-1">
                                      {chapter.title}
                                    </h4>
                                  </div>
                                  <div className="flex items-center gap-2 ml-2">
                                    {progress && (
                                      <Badge
                                        variant={progress.isCompleted ? "secondary" : "outline"}
                                        className="h-5 px-1.5 text-[10px] whitespace-nowrap"
                                        title={`Halaman ${progress.lastReadPage}/${progress.totalPages}`}
                                      >
                                        {progress.isCompleted ? "Selesai" : `${Math.round(progress.progressPercentage)}%`}
                                      </Badge>
                                    )}
                                    <span className="text-xs md:text-sm text-muted-foreground whitespace-nowrap">
                                      {chapter.update_time}
                                    </span>
                                  </div>
                                </div>
                              </Link>
                            );
                          })}
                          
                          {searchQuery && shownChapters.length === 0 && (
                            <div className="col-span-full p-8 text-center text-muted-foreground">
                              <p>Chapter "{searchQuery}" tidak ditemukan</p>
                            </div>
                          )}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>

              {/* Related Comics */}
              {data.related_comics?.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="mt-8"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold flex items-center">
                      <Book className="h-5 w-5 mr-2 text-primary" />
                      Komik Terkait
                    </h3>
                    {/* <Button variant="ghost" size="sm">
                      View All <ChevronRight className="h-4 w-4 ml-1" />
                    </Button> */}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
                    {data.related_comics.map((comic) => (
                      <Link
                        key={comic.url}
                        to={comicPath(comic.url)}
                        className="group"
                      >
                        <Card className="overflow-hidden border-muted/40 h-full transition-all hover:border-primary/40 hover:shadow-md">
                          <CardContent className="p-0 h-full flex flex-col">
                            <div className="relative aspect-[2/3] overflow-hidden">
                              <img
                                src={comic.image_url}
                                alt={comic.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                loading="lazy"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            <div className="p-3 flex-grow bg-card">
                              <h4 className="font-medium line-clamp-2 text-sm group-hover:text-primary transition-colors">
                                {comic.title}
                              </h4>
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ComicDetails;
