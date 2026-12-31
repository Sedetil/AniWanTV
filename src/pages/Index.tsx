import { useQuery } from "@tanstack/react-query";
import {
  fetchAnimeHomePage,
  fetchLatestAnime,
  fetchLatestComics,
  fetchPopularComics,
  homeTopAnime,
} from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroSection from "@/components/HeroSection";
import AnimeGrid from "@/components/AnimeGrid";
import AnimeCard from "@/components/AnimeCard";
import AnimeCardSkeleton from "@/components/AnimeCardSkeleton";
import ScrollRow, { ROW_CARD } from "@/components/ScrollRow";
import ComicCard from "@/components/ComicCard";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import ComicServerToggle from "@/components/ComicServerToggle";
import AfterFirstPaint from "@/components/AfterFirstPaint";
import ChatPreview from "@/components/ChatPreview";
import ContinueRow from "@/components/ContinueRow";
import RecommendedRow from "@/components/RecommendedRow";
import CommunityPicks from "@/components/community/CommunityPicks";
import { useComicProvider } from "@/hooks/useComicProvider";
import { useAuth } from "@/contexts/AuthContext";

const Index = () => {
  const { data: home, isLoading: topLoading } = useQuery({
    queryKey: ['animeHome'],
    queryFn: fetchAnimeHomePage,
  });
  const topAnime = home && homeTopAnime(home);

  const { data: latestAnime, isLoading: latestLoading } = useQuery({
    queryKey: ['latestAnime', 1],
    queryFn: () => fetchLatestAnime(1),
  });

  const [comicProvider] = useComicProvider();
  const { user } = useAuth();

  const { data: latestComics, isLoading: latestComicsLoading } = useQuery({
    queryKey: ['latestComics', user?.uid ?? 'guest', 1, comicProvider],
    queryFn: () => fetchLatestComics(1, comicProvider),
  });

  const { data: popularComics, isLoading: popularComicsLoading } = useQuery({
    queryKey: ['popularComics', comicProvider],
    queryFn: () => fetchPopularComics(comicProvider),
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        {/* Hero Section */}
        <HeroSection spotlight={home?.spotlightAnimes} comics={latestComics?.comic_list} loading={topLoading} />
        
        <div className="container mx-auto px-4 py-10 space-y-12">
          {/* Lanjutkan menonton / membaca (lintas perangkat, hanya saat login) */}
          <ContinueRow />

          {/* Judul baru sesuai yang terakhir ditonton / dibaca (hanya saat login) */}
          <RecommendedRow />

          {/* Rekomendasi dari rating & ulasan komunitas */}
          <CommunityPicks />

          {/* Top Anime Section */}
          <section>
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl md:text-3xl font-bold relative">
                Top Anime
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <Link to="/top" className="text-sm font-medium text-primary hover:underline flex items-center">
                Lihat Semua <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <ScrollRow>
              {topLoading
                ? Array.from({ length: 6 }).map((_, i) => <AnimeCardSkeleton key={i} className={ROW_CARD} />)
                : topAnime?.map((anime) => (
                    <div key={anime.url} className={ROW_CARD}>
                      <AnimeCard anime={anime} />
                    </div>
                  ))}
            </ScrollRow>
          </section>
          
          <AfterFirstPaint>
          {/* Popular Comics Section with Modern Design */}
          <section className="relative pt-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl md:text-3xl font-bold relative">
                Komik Terpopuler
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <Link to="/comics/popular" className="text-sm font-medium text-primary hover:underline flex items-center">
                Lihat Semua <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            <ScrollRow>
              {popularComicsLoading
                ? Array.from({ length: 6 }).map((_, i) => <AnimeCardSkeleton key={i} className={ROW_CARD} />)
                : popularComics?.slice(0, 12).map((comic) => (
                    <div key={comic.url} className={ROW_CARD}>
                      <ComicCard comic={comic} />
                    </div>
                  ))}
            </ScrollRow>
          </section>

          {/* Obrolan komunitas (pratinjau chat, sama dengan Beranda aplikasi) */}
          <ChatPreview />

          {/* Latest Releases Section */}
          <section>
            <AnimeGrid
              title={
                <div className="text-2xl md:text-3xl font-bold relative">
                  Anime Terbaru
                  <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
                </div>
              }
              animeList={latestAnime?.anime_list || []}
              loading={latestLoading}
              aspectRatio="portrait"
              viewType="grid"
            />
          </section>

          {/* Latest Comics Section with Modern Design */}
          <section className="relative">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl md:text-3xl font-bold relative">
                Komik Terbaru
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <ComicServerToggle className="ml-auto mr-4 hidden sm:flex" />
              <Link to="/comics" className="text-sm font-medium text-primary hover:underline flex items-center">
                Lihat Semua <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4 overflow-x-hidden">
              {latestComicsLoading
                ? Array.from({ length: 6 }).map((_, i) => <AnimeCardSkeleton key={i} />)
                : latestComics?.comic_list.slice(0, 6).map((comic) => <ComicCard key={comic.url} comic={comic} />)}
            </div>
          </section>
          </AfterFirstPaint>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Index;