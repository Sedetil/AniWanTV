import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchTopAnime,
  fetchLatestAnime,
  fetchLatestComics,
  fetchPopularComics,
  fetchComicDetails,
  TopAnime,
  LatestAnime,
  LatestComic,
  ComicDetails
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
import { motion } from "framer-motion";
import useScrollAnimation from "@/hooks/useScrollAnimation";

import ComicServerToggle from "@/components/ComicServerToggle";
import ChatPreview from "@/components/ChatPreview";
import ContinueRow from "@/components/ContinueRow";
import CommunityPicks from "@/components/community/CommunityPicks";
import { useComicProvider } from "@/hooks/useComicProvider";
import { useAuth } from "@/contexts/AuthContext";

const Index = () => {
  const [featuredAnime, setFeaturedAnime] = useState<(TopAnime | LatestAnime)[] | null>(null);
  const [featuredComicsWithRating, setFeaturedComicsWithRating] = useState<(LatestComic & { rating: string })[] | null>(null);
  
  const { data: topAnime, isLoading: topLoading } = useQuery({
    queryKey: ['topAnime'],
    queryFn: fetchTopAnime,
  });
  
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

  // Fetch comic details for latest comics to get ratings
  useEffect(() => {
    const fetchComicsWithRatings = async () => {
      if (latestComics && latestComics.comic_list.length > 0) {
        const comicsWithRatings: (LatestComic & { rating: string })[] = [];
        
        // Get first 5 latest comics
        const comicsToProcess = latestComics.comic_list.slice(0, 5);
        
        for (const comic of comicsToProcess) {
          try {
            const details = await fetchComicDetails(comic.url);
            comicsWithRatings.push({
              ...comic,
              rating: details.rating || "N/A"
            });
          } catch (error) {
            comicsWithRatings.push({
              ...comic,
              rating: "N/A"
            });
          }
        }
        
        setFeaturedComicsWithRating(comicsWithRatings);
      }
    };

    fetchComicsWithRatings();
  }, [latestComics]);
  
  // Set featured anime from top and latest anime
  useEffect(() => {
    if (topAnime && topAnime.length > 0) {
      // Get top 5 anime for featured section
      const featured = topAnime.slice(0, 5);
      setFeaturedAnime(featured);
    }
  }, [topAnime]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        {/* Hero Section */}
        <HeroSection
          featuredAnime={featuredAnime}
          featuredComics={featuredComicsWithRating}
          loading={topLoading || latestComicsLoading}
        />
        
        <div className="container mx-auto px-4 py-10 space-y-12">
          {/* Lanjutkan menonton / membaca (lintas perangkat, hanya saat login) */}
          <ContinueRow />

          {/* Rekomendasi dari rating & ulasan komunitas */}
          <CommunityPicks />

          {/* Top Anime Section */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-2xl md:text-3xl font-bold relative">
                Top Anime
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <Link to="/top" className="text-sm font-medium text-primary hover:underline flex items-center">
                Lihat Semua <i className="fas fa-arrow-right ml-1 text-xs"></i>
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
          </motion.section>
          
          {/* Popular Comics Section with Modern Design */}
          <motion.section
            className="relative pt-6"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl md:text-3xl font-bold relative">
                Komik Terpopuler
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <Link to="/comics/popular" className="text-sm font-medium text-primary hover:underline flex items-center">
                Lihat Semua <i className="fas fa-arrow-right ml-1 text-xs"></i>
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
          </motion.section>

          {/* Obrolan komunitas (pratinjau chat, sama dengan Beranda aplikasi) */}
          <ChatPreview />

          {/* Latest Releases Section */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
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
          </motion.section>

          {/* Latest Comics Section with Modern Design */}
          <motion.section
            className="relative"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl md:text-3xl font-bold relative">
                Komik Terbaru
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <ComicServerToggle className="ml-auto mr-4 hidden sm:flex" />
              <Link to="/comics" className="text-sm font-medium text-primary hover:underline flex items-center">
                Lihat Semua <i className="fas fa-arrow-right ml-1 text-xs"></i>
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4 overflow-x-hidden">
              {latestComicsLoading
                ? Array.from({ length: 6 }).map((_, i) => <AnimeCardSkeleton key={i} />)
                : latestComics?.comic_list.slice(0, 6).map((comic) => <ComicCard key={comic.url} comic={comic} />)}
            </div>
          </motion.section>

        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Index;