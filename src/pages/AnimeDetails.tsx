import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  fetchAnimeAboutInfo,
  fetchAnimeEpisodes,
  type AnimeBasic,
  type AnimeEpisode,
} from "@/api/animeApi";
import {
  Play,
  Calendar,
  Search,
  Star,
  Tag,
  Lock,
  LockOpen,
  Ticket,
  Bookmark as BookmarkIcon,
  BookmarkCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isDonghuaId } from "@/api/donghua";
import Header from "@/components/Header";
import GenreBadges from "@/components/GenreBadges";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import Footer from "@/components/Footer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RatingBadge, ReviewsPanel } from "@/components/community/Reviews";
import { reviewContentId } from "@/api/community";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { getEpisodeAccess, useIsPremium, useTicketStatus } from "@/hooks/useTickets";
import ListControls from "@/components/ListControls";
import { ageLabel, scoreLabel } from "@/lib/ratings";
import { episodeName } from "@/lib/episodeTitle";
import { useListPrefs } from "@/hooks/useListPrefs";
import { useHistoryState } from "@/hooks/useScrollMemory";
import { watchPath } from "@/lib/routes";
import { toast } from "sonner";

/** Badge per episode, sama dengan app (_buildEpisodeTicketBadge): premium tanpa badge. */
const EpisodeAccessBadge = ({ access }: { access: ReturnType<typeof getEpisodeAccess> | null }) => {
  if (access === "free") {
    return (
      <span className="shrink-0 rounded border border-green-400/40 bg-green-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-green-400">
        FREE
      </span>
    );
  }
  if (access === "unlocked") {
    return (
      <span className="flex shrink-0 items-center gap-1 rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-400">
        <LockOpen className="h-3 w-3" /> Aktif
      </span>
    );
  }
  if (access === "locked") {
    return (
      <span
        className="flex shrink-0 items-center gap-0.5 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400"
        aria-label="Terkunci, butuh 1 tiket"
      >
        <Lock className="h-3 w-3" /> 1
      </span>
    );
  }
  // Premium, atau status belum diketahui: tidak ada badge kunci.
  return <Play className="h-4 w-4 shrink-0 text-primary" />;
};

const PLACEHOLDER_POSTER = "https://via.placeholder.com/300x450?text=Anime+Poster";
const CATEGORIES: BookmarkType["category"][] = [
  "Ingin Ditonton", "Sedang Ditonton", "Favorit", "Selesai",
];

/** Ukuran rentang episode, sama dengan pilihan "1-100" di halaman nonton. */
const RANGE_SIZE = 100;

const splitRanges = (episodes: AnimeEpisode[]) => {
  const ranges: { label: string; items: AnimeEpisode[] }[] = [];
  for (let i = 0; i < episodes.length; i += RANGE_SIZE) {
    const items = episodes.slice(i, i + RANGE_SIZE);
    ranges.push({ label: `${items[0].number}–${items[items.length - 1].number}`, items });
  }
  return ranges;
};

const AIRING_STATUS: Record<string, string> = {
  "Currently Airing": "Sedang tayang",
  "Finished Airing": "Tamat",
  "Not yet aired": "Belum tayang",
};

/** "Oct 20, 1999 to ?" → "Oct 20, 1999 – sekarang". */
const airedLabel = (aired: string) => aired.replace(/ to \?$/, " – sekarang").replace(" to ", " – ");

const AnimeDetails = () => {
  const { animeId = "" } = useParams();
  const [activeTab, setActiveTab] = useHistoryState("tab", "overview");
  const bookmark = useBookmark(animeId);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<BookmarkType["category"]>("Ingin Ditonton");
  const [episodeQuery, setEpisodeQuery] = useState("");
  const [rangeIndex, setRangeIndex] = useState(0);
  const { layout, newestFirst, update: updateListPrefs } = useListPrefs("anime");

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
  const ticketsQuery = useTicketStatus(animeId);
  const tickets = ticketsQuery.data;
  const isPremium = useIsPremium(tickets);
  // Status akses sudah diketahui (premium dari profil, atau status tiket termuat).
  const accessKnown = isPremium || ticketsQuery.isFetched;

  useEffect(() => {
    setEpisodeQuery("");
  }, [animeId]);

  // Kategori terpilih mengikuti bookmark akun (termuat setelah login).
  const savedCategory = bookmark?.category;
  useEffect(() => {
    setSelectedCategory(savedCategory ?? "Ingin Ditonton");
  }, [animeId, savedCategory]);

  // Buka rentang yang berisi episode terakhir ditonton.
  const loadedEpisodes = episodesQuery.data?.episodes;
  const lastWatched = bookmark?.lastProgress ?? 0;
  useEffect(() => {
    if (!loadedEpisodes?.length) return;
    const index = loadedEpisodes.findIndex((ep) => ep.number === lastWatched);
    // Belum ada yang ditonton: mulai dari ujung sesuai urutan. Membalik urutan juga pindah ke ujungnya.
    const edge = newestFirst ? Math.max(0, Math.ceil(loadedEpisodes.length / RANGE_SIZE) - 1) : 0;
    setRangeIndex(index >= 0 ? Math.floor(index / RANGE_SIZE) : edge);
  }, [loadedEpisodes, lastWatched, newestFirst]);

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
  const ranges = splitRanges(episodes);
  const query = episodeQuery.trim().toLowerCase();
  // Cari: angka cocok dengan awal nomor episode, teks cocok dengan judul.
  const shownEpisodes = (() => {
    const list = query
      ? episodes.filter((ep) =>
          /^\d+$/.test(query)
            ? String(ep.number).startsWith(query)
            : ep.title?.toLowerCase().includes(query)
        )
      : ranges[Math.min(rangeIndex, Math.max(ranges.length - 1, 0))]?.items ?? [];
    return newestFirst ? [...list].reverse() : list;
  })();
  const lastWatchedEpisode = episodes.find((ep) => ep.number === lastWatched);
  // Sumber ikut memasukkan anime yang sedang dibuka, juga tautan pencarian ("?keyword=...").
  const otherAnimes = (list: AnimeBasic[]) =>
    list.filter(
      (a, i) =>
        a.id !== animeId &&
        a.id !== info.id &&
        !a.id.includes("?") &&
        !(a.name === info.name && a.poster === info.poster) &&
        list.findIndex((b) => b.id === a.id) === i
    );
  const relatedOnly = otherAnimes(infoQuery.data.relatedAnimes);
  const related = relatedOnly.length ? relatedOnly : otherAnimes(infoQuery.data.recommendedAnimes);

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

  const handleAddBookmark = () =>
    runBookmark(
      () => saveBookmark({ id: animeId, title, type: "anime", category: selectedCategory, imageUrl: poster }),
      "Ditambahkan ke bookmark"
    );

  const handleRemoveBookmark = () => runBookmark(() => removeBookmark(animeId), "Dihapus dari bookmark");

  const handleUpdateCategory = (category: BookmarkType["category"]) =>
    runBookmark(() => setBookmarkCategory(animeId, category), `Dipindah ke "${category}"`);

  // Bookmark = daftar rencana yang diisi user; riwayat otomatis ada di "Lanjutkan".
  // Bookmark yang sudah ada tetap diperbarui progres & kategorinya.
  const handleEpisodeClick = (episode: AnimeEpisode) => {
    recordBookmarkProgress(animeId, episode.number);
  };

  const score = scoreLabel(moreInfo.malscore);
  const age = ageLabel(info.stats.rating);

  // Judul + tombol utama. HP: di samping/bawah poster; desktop: di atas tab.
  const startEpisode = lastWatchedEpisode ?? episodes[0];
  const heading = (
    <>
      <h1 className="text-2xl md:text-3xl font-bold mb-2 [overflow-wrap:anywhere]">{title}</h1>
      <div className="min-h-[1px]">
        <RatingBadge type="anime" id={reviewContentId(animeId)} onClick={() => setActiveTab("reviews")} />
      </div>
    </>
  );
  const startButton = startEpisode && (
    <Button asChild size="lg" className="w-full gap-3 px-8 text-base md:w-auto">
      <Link to={watchPath(animeId, startEpisode.episodeId)} onClick={() => handleEpisodeClick(startEpisode)}>
        <Play className="h-5 w-5" />
        {lastWatchedEpisode ? `Lanjutkan Episode ${lastWatchedEpisode.number}` : "Mulai menonton"}
      </Link>
    </Button>
  );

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
          <PageBreadcrumb animeId={animeId} title={title} className="mb-6" />
          <div className="flex flex-col md:flex-row gap-8">
            <div className="w-full md:w-1/3 lg:w-1/4 space-y-6">
              {/* HP: poster kecil di samping judul supaya tombol tonton terlihat tanpa menggulir. */}
              <div className="flex items-center gap-4 md:block">
                <div className="aspect-[2/3] w-28 shrink-0 md:w-full overflow-hidden rounded-lg shadow-lg border border-border">
                  <img src={poster} alt={title} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1 md:hidden">{heading}</div>
              </div>
              {startButton && <div className="md:hidden">{startButton}</div>}
              <div className="space-y-4 text-sm">
                {score && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Skor:</span>
                    <Star className="h-4 w-4 text-yellow-500" fill="currentColor" />
                    <span>{score}</span>
                  </div>
                )}
                {age && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Usia:</span>
                    <span>{age}</span>
                  </div>
                )}
                {moreInfo.aired && moreInfo.aired !== "Unknown" && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Tayang:</span>
                    <Calendar className="h-4 w-4" />
                    <span>{airedLabel(moreInfo.aired)}</span>
                  </div>
                )}
                {moreInfo.status && moreInfo.status !== "Unknown" && (
                  <div className="flex gap-2 items-center">
                    <span className="text-muted-foreground">Status:</span>
                    <span>{AIRING_STATUS[moreInfo.status] ?? moreInfo.status}</span>
                  </div>
                )}
                {moreInfo.genres.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex gap-2 items-center">
                      <span className="text-muted-foreground">Genre:</span>
                      <Tag className="h-4 w-4" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <GenreBadges
                        kind={isDonghuaId(animeId) ? "donghua" : "anime"}
                        names={moreInfo.genres}
                        variant="secondary"
                        className="bg-primary/10 hover:bg-primary/20 text-primary dark:bg-muted dark:hover:bg-muted/80 dark:text-foreground"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <BookmarkAccountGate from={`/anime/${animeId}`}>
                {bookmark ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BookmarkCheck className="h-5 w-5 text-primary" />
                        <span className="text-sm font-medium">Di-bookmark</span>
                      </div>
                      <Button variant="outline" size="sm" onClick={handleRemoveBookmark} disabled={bookmarkBusy}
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
                    <Button variant="outline" className="w-full gap-2" onClick={handleAddBookmark}
                      disabled={bookmarkBusy}>
                      <BookmarkIcon className="h-4 w-4" /> Tambah ke bookmark
                    </Button>
                  </>
                )}
                </BookmarkAccountGate>
              </div>
            </div>

            <div className="flex-1">
              <div className="mb-6 hidden space-y-4 md:block">
                <div>{heading}</div>
                {startButton}
              </div>
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="mb-6">
                  <TabsTrigger value="overview">Ringkasan</TabsTrigger>
                  <TabsTrigger value="episodes">Episode ({episodes.length})</TabsTrigger>
                  <TabsTrigger value="reviews">Ulasan</TabsTrigger>
                </TabsList>

                <TabsContent value="reviews">
                  <ReviewsPanel type="anime" id={reviewContentId(animeId)} title={title} imageUrl={info.poster || null} />
                </TabsContent>

                <TabsContent value="overview" className="space-y-8">
                  <div className="space-y-4">
                    <h2 className="text-2xl font-semibold">Sinopsis</h2>
                    <p className="text-muted-foreground leading-relaxed text-base whitespace-pre-line">
                      {info.description || "Sinopsis belum tersedia."}
                    </p>
                  </div>

                  {related.length > 0 && (
                    <div className="space-y-6 pt-6">
                      <h2 className="text-2xl font-semibold">{relatedOnly.length ? "Anime terkait" : "Rekomendasi"}</h2>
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
                    <div className="space-y-4">
                      {/* Sama dengan app: penghitung tiket hanya untuk akun non-premium. */}
                      {accessKnown && !isPremium && tickets && !tickets.isGuest && (
                        <div className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-sm">
                          <span className="flex items-center gap-2 text-muted-foreground">
                            <Ticket className="h-4 w-4 text-primary" />
                            Tiket kamu
                          </span>
                          <span className="font-semibold">{tickets.tickets}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            type="search"
                            inputMode="search"
                            value={episodeQuery}
                            onChange={(e) => setEpisodeQuery(e.target.value)}
                            placeholder="Cari…"
                            className="pl-9"
                            aria-label="Cari episode"
                          />
                        </div>
                        {ranges.length > 1 && !query && (
                          <Select value={String(rangeIndex)} onValueChange={(v) => setRangeIndex(Number(v))}>
                            <SelectTrigger className="w-[128px] sm:w-[150px] shrink-0" aria-label="Rentang episode">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(newestFirst ? ranges.map((_, i) => ranges.length - 1 - i) : ranges.map((_, i) => i)).map((i) => (
                                <SelectItem key={ranges[i].label} value={String(i)}>Ep {ranges[i].label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        <ListControls layout={layout} newestFirst={newestFirst} onChange={updateListPrefs} />
                      </div>

                      {lastWatchedEpisode && !query && (
                        <Link to={watchPath(animeId, lastWatchedEpisode.episodeId)}
                          onClick={() => handleEpisodeClick(lastWatchedEpisode)}
                          className="flex items-center justify-between gap-3 rounded-md border border-primary/40 bg-primary/10 p-3 text-sm hover:bg-primary/15 transition-colors">
                          <span className="truncate">
                            Lanjutkan <span className="font-semibold">Episode {lastWatchedEpisode.number}</span>
                          </span>
                          <Play className="h-4 w-4 shrink-0 text-primary" />
                        </Link>
                      )}

                      {query && (
                        <p className="text-sm text-muted-foreground">
                          {shownEpisodes.length > 0 ? `${shownEpisodes.length} episode ditemukan` : "Episode tidak ditemukan."}
                        </p>
                      )}

                      <div className={layout === "grid"
                        ? "grid grid-cols-5 sm:grid-cols-8 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2"
                        : "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3"}>
                        {shownEpisodes.map((episode) => {
                          const access = accessKnown
                            ? getEpisodeAccess(tickets, episode.episodeId, episode.number, isPremium)
                            : null;
                          const isLast = episode.number === lastWatched;
                          if (layout === "grid") {
                            return (
                              <Link key={episode.episodeId} to={watchPath(animeId, episode.episodeId)}
                                onClick={() => handleEpisodeClick(episode)}
                                title={episode.title}
                                aria-label={`Episode ${episode.number}${access === "locked" ? ", terkunci" : ""}`}
                                className={`relative flex h-12 items-center justify-center rounded-md border bg-card text-sm font-semibold transition-colors hover:border-primary/60 hover:bg-primary/10 ${
                                  isLast ? "border-primary text-primary" : "border-border text-foreground"
                                }`}>
                                {episode.number}
                                {access === "locked" && <Lock className="absolute right-1 top-1 h-3 w-3 text-amber-400" />}
                                {access === "unlocked" && <LockOpen className="absolute right-1 top-1 h-3 w-3 text-sky-400" />}
                                {access === "free" && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-green-400" />}
                              </Link>
                            );
                          }
                          return (
                            <Link key={episode.episodeId} to={watchPath(animeId, episode.episodeId)}
                              onClick={() => handleEpisodeClick(episode)}
                              className={`p-3 rounded-md bg-card hover:bg-card/80 border flex items-center justify-between gap-3 transition-colors ${
                                isLast ? "border-primary" : "border-border"
                              }`}>
                              <span className="text-foreground truncate">
                                <span className="text-muted-foreground mr-2">{episode.number}.</span>
                                {episodeName(episode.title, episode.number) || `Episode ${episode.number}`}
                              </span>
                              <EpisodeAccessBadge access={access} />
                            </Link>
                          );
                        })}
                      </div>
                    </div>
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
