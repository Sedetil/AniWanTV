// ─── Tipe data anime (kontrak backend AniWan /api/v2/hianime/*) ───────────────

// Bentuk kartu yang dipakai AnimeGrid/HeroSection (dibagi dengan komik & donghua).
export interface TopAnime {
  title: string;
  url: string;
  image_url: string;
  rating: string;
  rank: string;
  episode?: string;
}

export interface LatestAnime {
  title: string;
  url: string;
  image_url: string;
  episode: string;
  views: string;
  duration: string;
  rank: string | null;
}

export interface AnimeEpisodes {
  sub: number;
  dub: number;
}

export interface AnimeBasic {
  id: string;
  name: string;
  jname: string;
  poster: string;
  duration?: string;
  type?: string;
  rating?: string;
  episodes?: AnimeEpisodes;
}

export interface SpotlightAnime {
  id: string;
  name: string;
  jname: string;
  /** Gambar melebar bila ada; selebihnya poster tegak. */
  poster: string;
  type?: string;
  description: string;
  rank: number;
  otherInfo: string[];
  episodes: AnimeEpisodes;
}

export interface Top10Anime {
  id: string;
  name: string;
  poster: string;
  rank: number;
  episodes: AnimeEpisodes;
}

export interface Top10Animes {
  today: Top10Anime[];
  week: Top10Anime[];
  month: Top10Anime[];
}

export interface AnimeHomePage {
  genres: { name: string; url: string }[];
  latestEpisodeAnimes: AnimeBasic[];
  spotlightAnimes: SpotlightAnime[];
  top10Animes: Top10Animes;
  topAiringAnimes: AnimeBasic[];
  topUpcomingAnimes: AnimeBasic[];
  trendingAnimes: Array<{ id: string; name: string; jname: string; poster: string; rank: number }>;
  mostPopularAnimes: AnimeBasic[];
  mostFavoriteAnimes: AnimeBasic[];
  latestCompletedAnimes: AnimeBasic[];
  _provider: string;
}

export interface AZListResponse {
  sortOption: string;
  animes: AnimeBasic[];
  totalPages: number;
  currentPage: number;
  hasNextPage: boolean;
}

export interface AnimeQtipInfo {
  id: string;
  name: string;
  jname: string;
  synonyms: string;
  malscore: string;
  quality: string;
  episodes: AnimeEpisodes;
  type: string;
  description: string;
  aired: string;
  status: string;
  genres: string[];
}

export interface CharacterVoiceActor {
  character: { id: string; poster: string; name: string; cast: string };
  voiceActor: { id: string; poster: string; name: string; cast: string };
}

export interface PromotionalVideo {
  title?: string;
  source?: string;
  thumbnail?: string;
}

export interface AnimeInfo {
  id: string;
  anilistId: number | null;
  malId: number | null;
  name: string;
  poster: string;
  description: string;
  stats: {
    rating: string;
    quality: string;
    episodes: AnimeEpisodes;
    type: string;
    duration: string;
  };
  promotionalVideos: PromotionalVideo[];
  charactersVoiceActors: CharacterVoiceActor[];
}

export interface AnimeMoreInfo {
  japanese: string;
  synonyms: string;
  aired: string;
  premiered: string;
  duration: string;
  status: string;
  malscore: string;
  genres: string[];
  studios: string;
  producers: string[];
  malId: number | null;
  anilistId: number | null;
}

export interface AnimeSeason {
  id: string;
  name: string;
  title: string;
  poster: string;
  isCurrent: boolean;
}

export interface AnimeAboutInfo {
  anime: { info: AnimeInfo; moreInfo: AnimeMoreInfo };
  seasons: AnimeSeason[];
  relatedAnimes: AnimeBasic[];
  recommendedAnimes: AnimeBasic[];
  mostPopularAnimes: AnimeBasic[];
  _provider: string;
}

export interface SearchResponse {
  animes: AnimeBasic[];
  mostPopularAnimes: AnimeBasic[];
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface SearchSuggestion {
  id: string;
  name: string;
  poster: string;
  jname: string;
  moreInfo: string[];
}

/** Genre untuk menu: `slug` dipakai di alamat halaman dan API. */
export interface GenreOption {
  name: string;
  slug: string;
}

export interface CategoryResponse {
  animes: AnimeBasic[];
  genres?: string[];
  top10Animes?: Top10Animes;
  topAiringAnimes?: AnimeBasic[];
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface ScheduledAnime {
  id: string;
  time: string;
  name: string;
  jname: string;
  airingTimestamp: number;
  secondsUntilAiring: number;
  /** Nomor episode yang tayang pada jam tersebut. */
  episode?: number;
}

export interface ScheduleResponse {
  scheduledAnimes: ScheduledAnime[];
}

/** Satu episode. `episodeId` contoh: "one-piece-100$ep=1" atau "animeku-629$ep=1180$vid=95581". */
export interface AnimeEpisode {
  number: number;
  title: string;
  episodeId: string;
  isFiller: boolean;
}

export interface EpisodesResponse {
  totalEpisodes: number;
  episodes: AnimeEpisode[];
}

export interface NextEpisodeSchedule {
  airingISOTimestamp: string | null;
  airingTimestamp: number | null;
  secondsUntilAiring: number | null;
}

export type EpisodeCategory = "sub" | "dub" | "raw";

export interface EpisodeServer {
  serverId: number;
  serverName: string;
}

export interface EpisodeServersResponse {
  episodeId: string;
  episodeNo: number;
  sub: EpisodeServer[];
  dub: EpisodeServer[];
  raw: EpisodeServer[];
  _provider?: string;
}

export interface StreamingSource {
  url: string;
  quality: string;
  isM3U8: boolean;
  type?: string;
}

export interface Subtitle {
  url: string;
  lang: string;
  label?: string;
  kind?: string;
  default?: boolean;
}

export interface IntroOutro {
  start: number;
  end: number;
}

export interface StreamingLinks {
  /** Cuplikan episode mendatar untuk layar awal player dari sumbernya. */
  thumbnail?: string | null;
  /** Gambar pratinjau progress bar dari sumbernya. */
  storyboard?: import("@/hooks/useSeekPreview").Storyboard | null;
  sources: StreamingSource[];
  subtitles: Subtitle[];
  tracks: Subtitle[];
  intro: IntroOutro;
  outro: IntroOutro;
  iframe: string;
  server: string;
  download: string;
  _provider?: string;
}
