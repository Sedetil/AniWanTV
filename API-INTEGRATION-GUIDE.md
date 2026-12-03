# AniWan API Integration Guide

## 📚 Overview

This project now uses the **AniWan API** (Enhanced Aniwatch API) which provides comprehensive anime information with multi-source fallback system, enhanced streaming capabilities, and rich metadata integration.

## 🔧 Configuration

### API Base URL

Update the `API_BASE_URL` in `src/api/animeApi.ts`:

```typescript
const API_BASE_URL = "https://your-aniwan-api-instance.com";
```

Replace with your deployed AniWan API instance URL.

## 🎯 Key Features

### ✨ Enhanced Anime Features

- **Multi-Source Fallback**: AnimeKai → Anikoto → MegaPlay for 99.9% uptime
- **Multiple Quality Options**: auto (adaptive), 1080p, 720p, 360p
- **Rich Subtitles**: 8 official languages + 12 auto-translated languages
- **AniList Integration**: MAL ID, AniList ID, ratings, studios, producers
- **Episode Tracking**: Intro/outro timestamps for skip functionality
- **Next Episode Schedule**: Countdown to next episode release

### 📖 Comic Features (Preserved)

- Latest comics with pagination
- Popular comics ranking
- Comic collections
- Chapter reading with image loading
- Comic search functionality

### 🎬 Donghua Features (Preserved)

- Popular donghua today
- Latest donghua releases
- Donghua recommendations
- Series and episode details
- Donghua search

## 📖 API Functions Reference

### Anime Functions (AniWan API)

#### Home Page
```typescript
fetchAnimeHomePage(): Promise<AnimeHomePage>
```
Returns home page data with spotlight, trending, top 10, latest episodes, etc.

#### A-Z List
```typescript
fetchAnimeAZList(sortOption: string, page: number): Promise<AZListResponse>
```
- `sortOption`: "all", "other", "0-9", or any letter a-z
- `page`: Page number (default: 1)

#### Quick Info (Qtip)
```typescript
fetchAnimeQtipInfo(animeId: string): Promise<AnimeQtipInfo>
```
Get quick tooltip information for an anime.

#### Detailed Info
```typescript
fetchAnimeAboutInfo(animeId: string): Promise<AnimeAboutInfo>
```
Get comprehensive anime details including:
- Basic info (name, poster, description)
- Stats (rating, quality, episodes, type, duration)
- More info (Japanese title, synonyms, aired, premiered, status, genres, studios, producers)
- MAL ID and AniList ID
- Promotional videos
- Characters and voice actors
- Seasons
- Related and recommended anime

#### Search
```typescript
searchAnime(
  query: string,
  page: number,
  filters?: {
    genres?: string;
    type?: string;
    sort?: string;
    season?: string;
    language?: string;
    status?: string;
    rated?: string;
    start_date?: string;
    end_date?: string;
    score?: string;
  }
): Promise<SearchResponse>
```

#### Search Suggestions
```typescript
fetchSearchSuggestions(query: string): Promise<SearchSuggestion[]>
```

#### Producer/Genre/Category
```typescript
fetchProducerAnimes(name: string, page: number): Promise<CategoryResponse>
fetchGenreAnimes(name: string, page: number): Promise<CategoryResponse>
fetchCategoryAnimes(category: string, page: number): Promise<CategoryResponse>
```

Categories: `most-favorite`, `most-popular`, `subbed-anime`, `dubbed-anime`, `recently-updated`, `recently-added`, `top-upcoming`, `top-airing`, `movie`, `special`, `ova`, `ona`, `tv`, `completed`

#### Schedule
```typescript
fetchAnimeSchedule(date: string): Promise<ScheduleResponse>
```
- `date`: Format yyyy-mm-dd

#### Episodes
```typescript
fetchAnimeEpisodes(animeId: string): Promise<EpisodesResponse>
```

#### Next Episode Schedule
```typescript
fetchNextEpisodeSchedule(animeId: string): Promise<NextEpisodeSchedule>
```

#### Episode Servers
```typescript
fetchEpisodeServers(animeEpisodeId: string): Promise<EpisodeServersResponse>
```

#### Streaming Links
```typescript
fetchEpisodeStreamingLinks(
  animeEpisodeId: string,
  server: string = "hd-1",
  category: "sub" | "dub" | "raw" = "sub"
): Promise<StreamingLinks>
```

Returns:
- **sources**: Array of streaming URLs with quality options
- **subtitles**: Array of subtitle files (.vtt)
- **intro/outro**: Timestamps for skip functionality
- **headers**: Required headers for streaming
- **_provider**: Source used (AnimeKai, MegaPlay, etc.)

### Comic Functions (Preserved)

```typescript
fetchLatestComics(page: number): Promise<PaginatedComicResponse>
fetchPopularComics(): Promise<PopularComic[]>
fetchLatestCollections(): Promise<ComicCollection[]>
fetchComicDetails(url: string): Promise<ComicDetails>
fetchChapterImages(chapterUrl: string): Promise<ChapterImages>
searchComics(query: string): Promise<ComicBasic[]>
```

### Donghua Functions (Preserved)

```typescript
fetchAnimexinPopularToday(): Promise<AnimexinPopularToday[]>
fetchAnimexinLatestRelease(): Promise<AnimexinLatestRelease[]>
fetchAnimexinRecommendation(): Promise<AnimexinRecommendation[]>
fetchAnimexinLatestBlog(): Promise<AnimexinBlog[]>
fetchAnimexinSeriesDetails(url: string): Promise<AnimexinSeriesDetails>
fetchAnimexinEpisodeDetails(url: string): Promise<AnimexinEpisodeDetails>
searchAnimexin(query: string): Promise<AnimexinBasic[]>
searchDonghua(query: string): Promise<AnimexinBasic[]>
```

## 🔄 Migration Guide

### Legacy Functions (Deprecated but Compatible)

For backward compatibility, these legacy functions are still available:

```typescript
// Old → New
fetchTopAnime() → fetchAnimeHomePage().mostPopularAnimes
fetchLatestAnime(page) → fetchCategoryAnimes("recently-updated", page)
fetchAnimeDetails(id) → fetchAnimeAboutInfo(id)
fetchEpisodeStreams(id) → fetchEpisodeStreamingLinks(id)
```

### Breaking Changes

1. **Anime ID Format**: Now uses kebab-case (e.g., `attack-on-titan-112`)
2. **Episode ID Format**: Now uses format like `steinsgate-3?ep=230`
3. **Response Structure**: Enhanced with more metadata (MAL ID, AniList ID, etc.)
4. **Streaming Response**: New structure with quality options and subtitle arrays

## 💡 Usage Examples

### Example 1: Fetch Home Page
```typescript
import { fetchAnimeHomePage } from './api/animeApi';

const homePage = await fetchAnimeHomePage();
console.log('Spotlight:', homePage.spotlightAnimes);
console.log('Top 10 Today:', homePage.top10Animes.today);
console.log('Trending:', homePage.trendingAnimes);
```

### Example 2: Search with Filters
```typescript
import { searchAnime } from './api/animeApi';

const results = await searchAnime('attack on titan', 1, {
  genres: 'action,adventure',
  type: 'tv',
  sort: 'score',
  status: 'finished-airing'
});
```

### Example 3: Get Streaming Links
```typescript
import { fetchEpisodeStreamingLinks } from './api/animeApi';

const streams = await fetchEpisodeStreamingLinks(
  'steinsgate-3?ep=230',
  'hd-1',
  'sub'
);

// Use auto quality for adaptive streaming
const autoStream = streams.sources.find(s => s.quality === 'auto');
console.log('Stream URL:', autoStream?.url);

// Get subtitles
console.log('Available subtitles:', streams.subtitles);

// Skip intro/outro
console.log('Intro:', streams.intro); // { start: 90, end: 180 }
console.log('Outro:', streams.outro); // { start: 1320, end: 1440 }
```

### Example 4: Get Anime Details with Metadata
```typescript
import { fetchAnimeAboutInfo } from './api/animeApi';

const anime = await fetchAnimeAboutInfo('attack-on-titan-112');

console.log('Title:', anime.anime.info.name);
console.log('Japanese:', anime.anime.moreInfo.japanese);
console.log('MAL ID:', anime.anime.moreInfo.malId);
console.log('AniList ID:', anime.anime.moreInfo.anilistId);
console.log('Genres:', anime.anime.moreInfo.genres);
console.log('Studios:', anime.anime.moreInfo.studios);
console.log('Producers:', anime.anime.moreInfo.producers);
```

## 🎨 UI Integration Tips

### Quality Selector
```typescript
const qualities = streams.sources.map(s => s.quality);
// ['auto', '1080p', '720p', '360p']
```

### Subtitle Selector
```typescript
const subtitles = streams.subtitles.map(s => ({
  label: s.label,
  lang: s.lang,
  url: s.url
}));
```

### Skip Intro/Outro Buttons
```typescript
if (currentTime >= streams.intro.start && currentTime <= streams.intro.end) {
  showSkipIntroButton();
}
```

### Next Episode Countdown
```typescript
const schedule = await fetchNextEpisodeSchedule(animeId);
if (schedule.secondsUntilAiring) {
  const hours = Math.floor(schedule.secondsUntilAiring / 3600);
  const minutes = Math.floor((schedule.secondsUntilAiring % 3600) / 60);
  console.log(`Next episode in ${hours}h ${minutes}m`);
}
```

## 🚀 Deployment

### Environment Variables

No environment variables needed for the client. Just update the `API_BASE_URL` in the code.

### CORS Configuration

The AniWan API handles CORS and proxies M3U8 URLs automatically. No additional configuration needed.

## 📝 Notes

- **Quality "auto"**: Uses HLS master playlist for adaptive streaming (recommended)
- **Subtitles**: Includes both original and auto-translated versions
- **Fallback System**: Automatically switches between sources if one is down
- **Provider Info**: Check `_provider` field to see which source was used
- **Mobile Support**: Direct URLs work on mobile with proper headers

## 🔗 Resources

- [AniWan API Documentation](https://github.com/ghoshRitesh12/aniwatch-api)
- [Original Aniwatch API](https://github.com/ghoshRitesh12/aniwatch-api)
- [HiAnime Website](https://hianimez.to)

## 📄 License

This integration follows the MIT License of the AniWan API project.
