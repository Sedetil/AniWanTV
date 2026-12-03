import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  fetchAnimeAboutInfo,
  fetchAnimeEpisodes,
  type AnimeBasic,
  type AnimeEpisode,
} from "@/api/animeApi";
import { ChevronLeft, Play, Calendar, Star, Tag, Lock, Bookmark as BookmarkIcon, BookmarkCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addBookmark, removeBookmark, getBookmark, updateCategory, updateProgress } from "@/utils/bookmarkUtils";
import { Bookmark as BookmarkType } from "@/types/bookmark";
import { getEpisodeAccess, useTicketStatus } from "@/hooks/useTickets";
import { watchPath } from "@/lib/routes";
import { toast } from "sonner";

const PLACEHOLDER_POSTER = "https://via.placeholder.com/300x450?text=Anime+Poster";
const CATEGORIES: BookmarkType["category"][] = [
  "Sedang Ditonton", "Favorit", "Selesai", "Ingin Ditonton", "Ingin Dibaca",
];

/** Kelompokkan per 25 episode agar daftar panjang tetap rapi. */
const groupEpisodes = (episodes: AnimeEpisode[]): Record<string, AnimeEpisode[]> => {
  if (episodes.length <= 25) return { "Semua Episode": episodes };
  const groups: Record<string, AnimeEpisode[]> = {};
  for (let i = 0; i < episodes.length; i += 25) {
    const chunk = episodes.slice(i, i + 25);
    groups[`Episode ${chunk[0].number}-${chunk[chunk.length - 1].number}`] = chunk;
  }
  return groups;
};

const AnimeDetails = () => {
  const { animeId = "" } = useParams();
  const [activeTab, setActiveTab] = useState("overview");
  const [bookmark, setBookmark] = useState<BookmarkType | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<BookmarkType["category"]>("Sedang Ditonton");

  const infoQuery = useQuery({
    queryKey: ["animeInfo", animeId],
    queryFn: () => fetchAnimeAboutInfo(animeId),
    enabled: Boolean(animeId),
  });
  const episodesQuery = useQuery({
    queryKey: ["animeEpisodes", animeId],
    queryFn: () => fetchAnimeEpisodes(animeId),
    enabled: Boolean(animeId),
  });
  const { data: tickets } = useTicketStatus(animeId);

  useEffect(() => {
    const existing = animeId ? getBookmark(animeId) : null;
    setBookmark(existing);
    if (existing) setSelectedCategory(existing.category);
  }, [animeId]);

  if (infoQuery.isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 pt-16">
          <div className="container mx-auto px-4 py-8 animate-pulse">
            <div className="flex flex-col md:flex-row gap-8">
              <div className="w-full md:w-1/3 lg:w-1/4 h-[400px] bg-muted-foreground/20 rounded-lg" />
              <div className="flex-1 space-y-6">
                <div className="h-8 bg-muted-foreground/20 rounded w-3/4" />
                <div className="h-4 bg-muted-foreground/20 rounded w-full" />
                <div className="h-4 bg-muted-foreground/20 rounded w-2/3" />
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (infoQuery.error || !infoQuery.data) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 pt-24">
          <div className="container mx-auto px-4 py-8 text-center">
            <h1 className="text-2xl font-bold mb-4">Anime tidak bisa dimuat</h1>
            <p className="text-muted-foreground mb-6">Coba lagi nanti atau cari judul lain.</p>
            <Link to="/"><Button>Kembali ke beranda</Button></Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { info, moreInfo } = infoQuery.data.anime;
  const title = info.name || animeId;
  const poster = info.poster || PLACEHOLDER_POSTER;
  const episodes = episodesQuery.data?.episodes ?? [];
  const episodeGroups = groupEpisodes(episodes);
  const related: AnimeBasic[] = infoQuery.data.relatedAnimes.length
    ? infoQuery.data.relatedAnimes
    : infoQuery.data.recommendedAnimes;

  const saveBookmark = (category: BookmarkType["category"], lastProgress?: number) => {
    const next = {
      ...(getBookmark(animeId) ?? { lastProgress: 0 }),
      id: animeId,
      title,
      type: "anime" as const,
      category,
      imageUrl: poster,
      ...(lastProgress !== undefined ? { lastProgress } : {}),
    };
    addBookmark(next);
    setBookmark(getBookmark(animeId));
  };

  const handleAddBookmark = () => {
    const existed = Boolean(bookmark);
    saveBookmark(selectedCategory);
    toast.success(existed ? "Bookmark diperbarui" : "Ditambahkan ke bookmark");
  };

  const handleRemoveBookmark = () => {
    removeBookmark(animeId);
    setBookmark(null);
    toast.success("Dihapus dari bookmark");
  };

  const handleUpdateCategory = (category: BookmarkType["category"]) => {
    updateCategory(animeId, category);
    setBookmark(getBookmark(animeId));
    setSelectedCategory(category);
  };

  const handleEpisodeClick = (episode: AnimeEpisode) => {
    if (!getBookmark(animeId)) saveBookmark("Sedang Ditonton");
    updateProgress(animeId, episode.number);
  };

  const rating = info.stats.rating && info.stats.rating !== "N/A" ? info.stats.rating : moreInfo.malscore;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div
        className="w-full h-[30vh] md:h-[45vh] bg-cover relative"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.4) 30%, rgba(0,0,0,0.8)), url("${poster}")`,
          backgroundPosition: "center 25%",
          backgroundColor: "var(--background, #000)",
        }}
      />
      <main className="flex-1 relative">
        <div className="container mx-auto px-4 py-8">
          <div className="mb-6">
            <Link to="/" className="inline-flex items-center text-muted-foreground hover:text-primary transition-colors">
              <ChevronLeft className="mr-1 h-4 w-4" />
              <span>Kembali ke beranda</span>
            </Link>
          </div>
          <div className="flex flex-col md:flex-row gap-8">
            <div className="w-full md:w-1/3 lg:w-1/4 space-y-6">
              <div className="aspect-[2/3] overflow-hidden rounded-lg shadow-lg border border-border">
                <img src={poster} alt={title} className="w-full h-full object-cover" />
              </div>
              <div className="space-y-4 text-sm">
                {rating && rating !== "N/A" && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Rating:</span>
                    <Star className="h-4 w-4 text-yellow-500" fill="currentColor" />
                    <span>{rating}</span>
                  </div>
                )}
                {moreInfo.aired && moreInfo.aired !== "Unknown" && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Tayang:</span>
                    <Calendar className="h-4 w-4" />
                    <span>{moreInfo.aired}</span>
                  </div>
                )}
                {moreInfo.status && moreInfo.status !== "Unknown" && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Status:</span>
                    <span>{moreInfo.status}</span>
                  </div>
                )}
                {moreInfo.genres.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex gap-2 items-center">
                      <span className="text-muted-foreground">Genre:</span>
                      <Tag className="h-4 w-4" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {moreInfo.genres.map((genre) => (
                        <Badge key={genre} variant="secondary"
                          className="bg-primary/10 hover:bg-primary/20 text-primary dark:bg-muted dark:hover:bg-muted/80 dark:text-foreground">
                          {genre}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {bookmark ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BookmarkCheck className="h-5 w-5 text-primary" />
                        <span className="text-sm font-medium">Di-bookmark</span>
                      </div>
                      <Button variant="outline" size="sm" onClick={handleRemoveBookmark}
                        className="text-destructive hover:bg-destructive/10">
                        Hapus
                      </Button>
                    </div>
                    <CategorySelect value={selectedCategory} onChange={handleUpdateCategory} />
                    {bookmark.lastProgress > 0 && (
                      <p className="text-xs text-muted-foreground">Terakhir ditonton: Episode {bookmark.lastProgress}</p>
                    )}
                  </>
                ) : (
                  <>
                    <CategorySelect value={selectedCategory} onChange={setSelectedCategory} />
                    <Button variant="outline" className="w-full gap-2" onClick={handleAddBookmark}>
                      <BookmarkIcon className="h-4 w-4" /> Tambah ke bookmark
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-4">{title}</h1>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="mb-6">
                  <TabsTrigger value="overview">Ringkasan</TabsTrigger>
                  <TabsTrigger value="episodes">Episode ({episodes.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-8">
                  <div className="space-y-4">
                    <h2 className="text-2xl font-semibold">Sinopsis</h2>
                    <p className="text-muted-foreground leading-relaxed text-base whitespace-pre-line">
                      {info.description || "Sinopsis belum tersedia."}
                    </p>
                  </div>

                  {episodes.length > 0 && (
                    <div className="py-4">
                      <Link to={watchPath(animeId, episodes[0].episodeId)} onClick={() => handleEpisodeClick(episodes[0])}>
                        <Button size="lg" className="gap-3 px-8 py-3 text-base">
                          <Play className="h-5 w-5" /> Mulai menonton
                        </Button>
                      </Link>
                    </div>
                  )}

                  {related.length > 0 && (
                    <div className="space-y-6 pt-6">
                      <h2 className="text-2xl font-semibold">Anime terkait</h2>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                        {related.map((anime) => (
                          <Link key={anime.id} to={`/anime/${anime.id}`} className="group space-y-3">
                            <div className="aspect-[3/4] overflow-hidden rounded-lg bg-muted shadow-md">
                              <img src={anime.poster || PLACEHOLDER_POSTER} alt={anime.name} loading="lazy"
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                            </div>
                            <h3 className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors">
                              {anime.name}
                            </h3>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="episodes" className="space-y-6">
                  {episodesQuery.isLoading ? (
                    <p className="py-12 text-center text-muted-foreground">Memuat episode…</p>
                  ) : episodes.length === 0 ? (
                    <p className="py-12 text-center text-muted-foreground">Belum ada episode.</p>
                  ) : (
                    Object.entries(episodeGroups).map(([groupName, group]) => (
                      <div key={groupName} className="space-y-4">
                        <h3 className="text-lg font-semibold">{groupName}</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                          {group.map((episode) => {
                            const locked = getEpisodeAccess(tickets, episode.episodeId, episode.number) === "locked";
                            return (
                              <Link key={episode.episodeId} to={watchPath(animeId, episode.episodeId)}
                                onClick={() => handleEpisodeClick(episode)}
                                className="p-3 rounded-md bg-card hover:bg-card/80 border border-border flex items-center justify-between gap-3 transition-colors">
                                <span className="text-foreground truncate">
                                  <span className="text-muted-foreground mr-2">{episode.number}.</span>
                                  {episode.title}
                                </span>
                                {locked ? (
                                  <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Terkunci" />
                                ) : (
                                  <Play className="h-4 w-4 shrink-0 text-primary" />
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

const CategorySelect = ({
  value,
  onChange,
}: {
  value: BookmarkType["category"];
  onChange: (category: BookmarkType["category"]) => void;
}) => (
  <div className="flex items-center gap-2">
    <span className="text-xs text-muted-foreground">Kategori:</span>
    <Select value={value} onValueChange={(v) => onChange(v as BookmarkType["category"])}>
      <SelectTrigger className="h-8 text-xs w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CATEGORIES.map((c) => (
          <SelectItem key={c} value={c}>{c}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

export default AnimeDetails;
