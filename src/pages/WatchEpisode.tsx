import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CommentSection from "@/components/community/CommentSection";
import EpisodeVotes from "@/components/community/EpisodeVotes";
import { episodeThreadKey } from "@/api/community";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Lock, Play, Share2, Ticket, Crown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  ApiError,
  fetchAnimeAboutInfo,
  fetchAnimeEpisodes,
  fetchEpisodeServers,
  episodeThumbnailUrl,
  fetchEpisodeStreamingLinks,
  isDonghuaId,
  type AnimeEpisode,
  type EpisodeCategory,
  type Subtitle,
} from "@/api/animeApi";
import Header from "@/components/Header";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import VideoPlayer, { type VideoSubtitle } from "@/components/VideoPlayer";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { episodeName } from "@/lib/episodeTitle";
import { APP_DOWNLOAD_URL } from "@/lib/constants";
import { useAuth } from "@/contexts/AuthContext";
import { getEpisodeAccess, useIsPremium, useTicketStatus, useUnlockEpisode } from "@/hooks/useTickets";
import { recordBookmarkProgress } from "@/services/bookmarks";
import ListControls from "@/components/ListControls";
import { useListPrefs } from "@/hooks/useListPrefs";
import { LATEST_EPISODE, watchPath } from "@/lib/routes";
import { getWatchProgress, saveWatchProgress } from "@/services/watchHistory";

const CATEGORY_LABEL: Record<EpisodeCategory, string> = { sub: "Sub", dub: "Dub", raw: "Raw" };

/**
 * Sama dengan aplikasi (video_player_screen.dart `_userVisibleTracks`): hanya
 * tampilkan satu track Indonesia dan satu Inggris. Indonesia didahulukan sebagai default.
 */
const pickAppSubtitles = (tracks: Subtitle[]): VideoSubtitle[] => {
  const find = (word: string) =>
    tracks.find((t) => t.url && `${t.lang} ${t.label ?? ""}`.toLowerCase().includes(word));
  const out: VideoSubtitle[] = [];
  const id = find("indonesia");
  const en = find("english");
  if (id) out.push({ url: id.url, lang: "Indonesia", label: "Indonesia" });
  if (en) out.push({ url: en.url, lang: "English", label: "English" });
  return out;
};
const RANGE_SIZE = 100;

const WatchEpisode = () => {
  const { animeId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const [category, setCategory] = useState<EpisodeCategory>("sub");
  const [serverName, setServerName] = useState<string | null>(null);
  const [quality, setQuality] = useState<string | null>(null);
  const episodesPanelRef = useRef<HTMLElement>(null);

  // ─── Data anime & episode ────────────────────────────────────────────────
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
  const episodes = useMemo(() => episodesQuery.data?.episodes ?? [], [episodesQuery.data]);
  const epParam = searchParams.get("ep");
  const wantsLatest = epParam === LATEST_EPISODE;
  const currentIndex = Math.max(
    0,
    wantsLatest ? episodes.length - 1 : episodes.findIndex((e) => e.episodeId === epParam)
  );
  const current: AnimeEpisode | undefined = episodes[currentIndex];
  const currentName = current ? episodeName(current.title, current.number) : "";
  const latestId = wantsLatest ? current?.episodeId : undefined;
  // Alamat diganti ke episode aslinya, supaya link yang dibagikan tetap menunjuk episode ini.
  useEffect(() => {
    if (latestId) navigate(watchPath(animeId, latestId), { replace: true });
  }, [animeId, latestId, navigate]);
  const prev = episodes[currentIndex - 1];
  const next = episodes[currentIndex + 1];

  const title = infoQuery.data?.anime.info.name || animeId;
  const poster = infoQuery.data?.anime.info.poster;

  // ─── Akses (gratis / premium / tiket) ────────────────────────────────────
  const tickets = useTicketStatus(animeId);
  const isPremium = useIsPremium(tickets.data);
  const access = current ? getEpisodeAccess(tickets.data, current.episodeId, current.number, isPremium) : "free";
  const unlock = useUnlockEpisode();

  // ─── Server & sumber video ───────────────────────────────────────────────
  const serversQuery = useQuery({
    queryKey: ["episodeServers", current?.episodeId],
    queryFn: () => fetchEpisodeServers(current!.episodeId),
    enabled: Boolean(current),
  });
  const availableCategories = (["sub", "dub", "raw"] as EpisodeCategory[]).filter(
    (c) => (serversQuery.data?.[c]?.length ?? 0) > 0
  );
  const activeCategory = availableCategories.includes(category) ? category : availableCategories[0] ?? "sub";
  const servers = serversQuery.data?.[activeCategory] ?? [];
  const activeServer = servers.find((s) => s.serverName === serverName)?.serverName ?? servers[0]?.serverName;

  const sourcesQuery = useQuery({
    queryKey: ["episodeSources", user?.uid ?? "guest", current?.episodeId, activeServer, activeCategory],
    queryFn: () => fetchEpisodeStreamingLinks(current!.episodeId, activeServer!, activeCategory),
    // Dimuat bersamaan dengan status tiket (bukan menunggunya): backend sendiri yang
    // memeriksa akses episode, dan bila terkunci membalas 403 → lockedByServer.
    enabled: Boolean(current && activeServer) && !authLoading && !(tickets.isFetched && access === "locked"),
    // Episode terkunci (401/403) tidak perlu dicoba ulang.
    retry: (count, error) => !(error instanceof ApiError && [401, 403].includes(error.status)) && count < 1,
    staleTime: 0,
  });
  const lockedByServer = sourcesQuery.error instanceof ApiError && sourcesQuery.error.isLocked;
  // Tunggu status akun terbaru dulu, agar akun premium tidak sempat melihat layar "terkunci".
  const isLocked = (tickets.isFetched && access === "locked") || lockedByServer;

  const sources = sourcesQuery.data?.sources ?? [];
  const activeSource = sources.find((s) => s.quality === quality) ?? sources[0];
  // Gambar pratinjau di progress bar cukup dari kualitas terendah.
  const previewSource = sources
    .filter((s) => /\d{3,4}p/.test(s.quality))
    .sort((a, b) => parseInt(a.quality, 10) - parseInt(b.quality, 10))[0];
  const subtitles = useMemo(() => pickAppSubtitles(sourcesQuery.data?.tracks ?? []), [sourcesQuery.data]);

  // Kualitas dipilih ulang tiap ganti episode.
  useEffect(() => setQuality(null), [current?.episodeId]);

  // ─── Riwayat tonton (sama dengan app: Firestore watch_history) ──────────────
  const progressQuery = useQuery({
    queryKey: ["watchProgress", user?.uid ?? "guest", current?.episodeId],
    queryFn: () => getWatchProgress(current!.episodeId),
    enabled: Boolean(current) && !authLoading,
    staleTime: 0,
  });

  const lastSavedRef = useRef(-1);
  const lastKnownRef = useRef<{ t: number; d: number } | null>(null);

  const persistProgress = useCallback(
    (t: number, d: number) => {
      if (!current) return;
      saveWatchProgress({
        episodeId: current.episodeId,
        lastPosition: t,
        duration: d,
        animeId,
        animeTitle: title,
        episodeNumber: String(current.number),
        episodeTitle: current.title,
        imageUrl: poster,
      });
    },
    [current, animeId, title, poster]
  );

  // Aturan app: abaikan < 3 detik; simpan tiap selisih >= 5 detik (maju atau mundur/seek).
  const handleProgress = useCallback(
    (t: number, d: number) => {
      if (!Number.isFinite(d) || d <= 0 || t < 3) return;
      lastKnownRef.current = { t, d };
      if (lastSavedRef.current === -1 || Math.abs(t - lastSavedRef.current) >= 5) {
        lastSavedRef.current = t;
        persistProgress(t, d);
      }
    },
    [persistProgress]
  );

  // Simpan posisi terakhir saat pindah episode / meninggalkan halaman / tab ditutup.
  useEffect(() => {
    lastSavedRef.current = -1;
    lastKnownRef.current = null;
    const flush = () => {
      const last = lastKnownRef.current;
      if (last) persistProgress(last.t, last.d);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [persistProgress]);

  // Perbarui progres bookmark yang sudah disimpan user (tidak membuat bookmark baru:
  // riwayat tonton otomatis ada di baris "Lanjutkan").
  useEffect(() => {
    if (!current) return;
    recordBookmarkProgress(animeId, current.number);
  }, [animeId, current]);

  // ─── Daftar episode (dikelompokkan per 100) ──────────────────────────────
  const ranges = useMemo(() => {
    const out: { label: string; start: number }[] = [];
    for (let i = 0; i < episodes.length; i += RANGE_SIZE) {
      const chunk = episodes.slice(i, i + RANGE_SIZE);
      out.push({ label: `${chunk[0].number}–${chunk[chunk.length - 1].number}`, start: i });
    }
    return out;
  }, [episodes]);
  const [rangeStart, setRangeStart] = useState(0);
  useEffect(() => setRangeStart(Math.floor(currentIndex / RANGE_SIZE) * RANGE_SIZE), [currentIndex]);
  const { layout, newestFirst, update: updateListPrefs } = useListPrefs("anime");
  const rangeEpisodes = episodes.slice(rangeStart, rangeStart + RANGE_SIZE);
  const visibleEpisodes = newestFirst ? rangeEpisodes.reverse() : rangeEpisodes;

  // Buka halaman / ganti episode → mulai dari atas (pemutar), bukan posisi scroll halaman sebelumnya.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [current?.episodeId]);

  // Episode aktif digulir ke tengah daftar episode saja. scrollIntoView() ikut
  // menggulir seluruh halaman, sehingga di HP halaman turun ke daftar episode.
  const episodeListRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const list = episodeListRef.current;
    const item = activeItemRef.current;
    if (!list || !item) return;
    const offset = item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - (list.clientHeight - item.offsetHeight) / 2;
  }, [current?.episodeId, rangeStart, newestFirst, layout]);

  // ─── Aksi ─────────────────────────────────────────────────────────────────
  const goToLogin = () => navigate("/login", { state: { from: location.pathname + location.search } });

  const handleUnlock = async () => {
    if (!current) return;
    try {
      const result = await unlock.mutateAsync({
        animeId,
        episodeId: current.episodeId,
        episodeNumber: current.number,
      });
      if (result.success) toast.success(result.message || "Episode dibuka selama 24 jam");
      else toast.error(result.message || "Gagal membuka episode");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuka episode");
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: `${title} - Episode ${current?.number ?? ""}`,
      text: `Tonton ${title} Episode ${current?.number ?? ""} di AniWanTV`,
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
        toast.success("Link disalin");
      }
    } catch {
      /* dibatalkan pengguna */
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  if (episodesQuery.isLoading || infoQuery.isLoading) {
    return (
      <Shell>
        <div className="w-full aspect-video bg-muted rounded-lg animate-pulse" />
      </Shell>
    );
  }

  if (episodesQuery.error || !current) {
    return (
      <Shell>
        <div className="py-16 text-center space-y-4">
          <h1 className="text-2xl font-bold">Episode tidak ditemukan</h1>
          <Link to={`/anime/${animeId}`}><Button>Kembali ke anime</Button></Link>
        </div>
      </Shell>
    );
  }

  const freeLimit = tickets.data?.freeEpisodesLimit ?? 2;
  const ticketCount = tickets.data?.tickets ?? 0;
  // Jalan keluar dari layar terkunci: episode pertama yang bisa langsung ditonton.
  const freeEpisode = episodes.find((ep) => ep.number <= freeLimit && ep.episodeId !== current.episodeId);
  const freeEpisodeButton = freeEpisode && (
    <Button asChild variant="outline" className="gap-2 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white">
      <Link to={watchPath(animeId, freeEpisode.episodeId)}>
        <Play className="h-4 w-4" /> Tonton episode {freeEpisode.number} gratis
      </Link>
    </Button>
  );

  return (
    <Shell breadcrumb={<PageBreadcrumb animeId={animeId} title={title} episode={current.number} />}>
      {/* HP: pemutar → daftar episode → komentar. Desktop: komentar di bawah pemutar, daftar episode di kanan. */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Pemutar */}
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {/* HP: pemutar selebar layar (px-4 halaman ditiadakan), tanpa sudut membulat. */}
          <div className="max-sm:-mx-4 max-sm:[&>*]:rounded-none">
            {isLocked ? (
              <div className="w-full aspect-video rounded-lg border border-white/10 bg-gradient-to-b from-black to-zinc-900 flex items-center justify-center p-6">
                <div className="max-w-md text-center space-y-4">
                  <Lock className="h-10 w-10 mx-auto text-primary" />
                  <h2 className="text-xl font-semibold text-white">Episode {current.number} terkunci</h2>
                  <p className="text-sm text-gray-400">
                    Episode 1–{freeLimit} gratis. Episode berikutnya bisa ditonton dengan Premium, atau dibuka
                    selama 24 jam memakai 1 tiket.
                  </p>
                  {!user ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button onClick={goToLogin}>Masuk untuk membuka</Button>
                      {freeEpisodeButton}
                    </div>
                  ) : ticketCount > 0 ? (
                    <Button onClick={handleUnlock} disabled={unlock.isPending} className="gap-2">
                      {unlock.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />}
                      Buka 24 jam (1 tiket, sisa {ticketCount})
                    </Button>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-amber-400">Tiket kamu habis.</p>
                      <p className="text-xs text-gray-400">
                        Tiket gratis didapat dari iklan berhadiah di aplikasi Android; Premium juga dibeli lewat aplikasi.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <a href={APP_DOWNLOAD_URL}>
                          <Button variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white">Download aplikasi</Button>
                        </a>
                        {freeEpisodeButton}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : sourcesQuery.isLoading || serversQuery.isLoading || (!tickets.isFetched && access === "locked") || progressQuery.isLoading ? (
              <div className="w-full aspect-video bg-black rounded-lg flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : activeSource ? (
              <VideoPlayer
                // Tanpa URL di key: ganti kualitas hanya mengganti src (posisi tonton tetap).
                key={`${current.episodeId}|${activeServer}|${activeCategory}`}
                src={activeSource.url}
                previewSrc={previewSource?.url}
                storyboard={sourcesQuery.data?.storyboard}
                title={`${title} - Episode ${current.number}`}
                poster={poster}
                thumbnail={sourcesQuery.data?.thumbnail}
                subtitles={subtitles}
                qualities={sources.map((s) => s.quality)}
                quality={activeSource.quality}
                onQualityChange={setQuality}
                startTime={progressQuery.data?.lastPosition}
                onProgress={handleProgress}
                onEnded={() => next && navigate(watchPath(animeId, next.episodeId))}
                onNextEpisode={next ? () => navigate(watchPath(animeId, next.episodeId)) : undefined}
                onShowEpisodes={() => episodesPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              />
            ) : isDonghuaId(animeId) && sourcesQuery.data?.iframe?.startsWith("https://") ? (
              // Server tanpa video langsung (mis. donghua Rumble/Dailymotion): pemutar embed-nya.
              <div className="w-full aspect-video bg-black rounded-lg overflow-hidden">
                <iframe
                  key={`${current.episodeId}|${activeServer}`}
                  src={sourcesQuery.data.iframe}
                  title={`${title} - Episode ${current.number}`}
                  className="w-full h-full border-0"
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="origin"
                />
              </div>
            ) : (
              <div className="w-full aspect-video bg-black rounded-lg flex items-center justify-center text-center p-6">
                <p className="text-gray-400">
                  {sourcesQuery.error ? "Sumber video gagal dimuat. Coba server lain." : "Tidak ada sumber video untuk episode ini."}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-foreground">{title}</h1>
              <p className="text-muted-foreground">
                Episode {current.number}
                {currentName && ` · ${currentName}`}
                {access === "premium" && <span className="ml-2 inline-flex items-center gap-1 text-amber-400"><Crown className="h-3 w-3" />Premium</span>}
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <EpisodeVotes episodeId={current.episodeId} />
              <Button variant="outline" size="sm" disabled={!prev} onClick={() => prev && navigate(watchPath(animeId, prev.episodeId))}
                className="bg-card border-border text-foreground">
                <ChevronLeft className="h-4 w-4" /> Seb.
              </Button>
              <Button variant="outline" size="sm" disabled={!next} onClick={() => next && navigate(watchPath(animeId, next.episodeId))}
                className="bg-card border-border text-foreground">
                Berik. <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={handleShare} className="bg-card border-border text-foreground">
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Pilihan audio & server (kualitas & subtitle ada di menu setting player) */}
          {!isLocked && (
            <div className="space-y-3 rounded-lg border border-border bg-card p-4">
              {availableCategories.length > 1 && (
                <OptionRow label="Audio">
                  {availableCategories.map((c) => (
                    <Option key={c} active={c === activeCategory} onClick={() => setCategory(c)}>{CATEGORY_LABEL[c]}</Option>
                  ))}
                </OptionRow>
              )}
              {servers.length > 0 && (
                <OptionRow label="Server">
                  {servers.map((s, i) => {
                    // Sama dengan aplikasi: server selain yang pertama khusus Premium (dikunci juga di backend).
                    const locked = i > 0 && !isPremium;
                    return (
                      <Option
                        key={s.serverName}
                        active={s.serverName === activeServer}
                        onClick={() => (locked ? toast.info("Server ini khusus pengguna Premium") : setServerName(s.serverName))}
                      >
                        {locked && <Lock className="h-3 w-3" aria-label="Khusus Premium" />}
                        {s.serverName}
                      </Option>
                    );
                  })}
                </OptionRow>
              )}
              {serversQuery.data && servers.length === 0 && (
                <p className="text-sm text-muted-foreground">Belum ada server untuk episode ini.</p>
              )}
            </div>
          )}
        </div>

        {/* Daftar episode */}
        <aside ref={episodesPanelRef} className="w-full scroll-mt-20 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between gap-2 p-3 border-b border-border">
              <h2 className="font-semibold text-foreground">Episode ({episodes.length})</h2>
              <div className="flex items-center gap-1.5">
              {ranges.length > 1 && (
                <Select value={String(rangeStart)} onValueChange={(v) => setRangeStart(Number(v))}>
                  <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(newestFirst ? [...ranges].reverse() : ranges).map((r) => <SelectItem key={r.start} value={String(r.start)}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              <ListControls layout={layout} newestFirst={newestFirst} onChange={updateListPrefs} className="h-8 w-8" />
              </div>
            </div>
            <div
              ref={episodeListRef}
              className={cn("max-h-[60vh] lg:max-h-[75vh] overflow-y-auto p-2", layout === "grid" ? "grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2" : "space-y-1")}
            >
              {visibleEpisodes.map((ep) => {
                const isCurrent = ep.episodeId === current.episodeId;
                const epLocked =
                  tickets.isFetched && getEpisodeAccess(tickets.data, ep.episodeId, ep.number, isPremium) === "locked";
                if (layout === "grid") {
                  return (
                    <Link
                      key={ep.episodeId}
                      ref={isCurrent ? activeItemRef : undefined}
                      to={watchPath(animeId, ep.episodeId)}
                      replace
                      title={ep.title}
                      aria-label={`Episode ${ep.number}${epLocked ? ", terkunci" : ""}`}
                      aria-current={isCurrent ? "page" : undefined}
                      className={cn(
                        "relative flex h-11 items-center justify-center rounded-md border text-sm font-semibold transition-colors",
                        isCurrent ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground/80 hover:bg-muted"
                      )}
                    >
                      {ep.number}
                      {epLocked && <Lock className="absolute right-1 top-1 h-3 w-3 text-muted-foreground" />}
                    </Link>
                  );
                }
                const name = episodeName(ep.title, ep.number);
                return (
                  <Link
                    key={ep.episodeId}
                    ref={isCurrent ? activeItemRef : undefined}
                    to={watchPath(animeId, ep.episodeId)}
                    replace
                    className={cn(
                      "group flex items-start gap-3 rounded-lg p-1.5 text-sm transition-colors",
                      isCurrent ? "bg-primary/15" : "hover:bg-muted"
                    )}
                    aria-current={isCurrent ? "page" : undefined}
                  >
                    <EpisodeThumb episodeId={ep.episodeId} number={ep.number} poster={poster} locked={epLocked} playing={isCurrent} />
                    <span className="min-w-0 flex-1 py-0.5">
                      <span className={cn("line-clamp-2 font-medium leading-snug", isCurrent ? "text-primary" : "text-foreground")}>
                        {name || `Episode ${ep.number}`}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{name ? `Episode ${ep.number}` : title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {isCurrent ? "Sedang diputar" : epLocked ? "Terkunci · 1 tiket" : ""}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>

        <CommentSection threadKey={episodeThreadKey(animeId, current.episodeId)} className="min-w-0 lg:col-start-1 lg:row-start-2" />
      </div>
    </Shell>
  );
};

const Shell = ({ children, breadcrumb }: { children: React.ReactNode; breadcrumb?: React.ReactNode }) => (
  <div className="min-h-screen flex flex-col bg-background">
    <Header />
    <main className="flex-1 pt-20">
      <div className="container mx-auto px-4 py-6 space-y-4">
        {breadcrumb}
        {children}
      </div>
    </main>
  </div>
);

/** Cuplikan episode di daftar samping. Bila tidak ada, poster anime yang diredupkan. */
const EpisodeThumb = ({
  episodeId,
  number,
  poster,
  locked,
  playing,
}: {
  episodeId: string;
  number: number;
  poster?: string;
  locked: boolean;
  playing: boolean;
}) => {
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");
  return (
    <span className="relative block aspect-video w-36 shrink-0 overflow-hidden rounded-md bg-muted">
      {state === "none" && poster && (
        <img src={poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-50" />
      )}
      {state !== "none" && (
        <img
          src={episodeThumbnailUrl(episodeId)}
          alt=""
          loading="lazy"
          onLoad={() => setState("ready")}
          onError={() => setState("none")}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105",
            state === "ready" ? "opacity-100" : "opacity-0"
          )}
        />
      )}
      {(locked || playing) && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45">
          {locked ? <Lock className="h-5 w-5 text-white" /> : <Play className="h-6 w-6 fill-white text-white" />}
        </span>
      )}
      <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
        Ep {number}
      </span>
    </span>
  );
};

const OptionRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="w-16 text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
    {children}
  </div>
);

const Option = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <Button
    size="sm"
    variant={active ? "default" : "secondary"}
    onClick={onClick}
    className={active ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-muted text-foreground hover:bg-primary/15"}
  >
    {children}
  </Button>
);

export default WatchEpisode;
