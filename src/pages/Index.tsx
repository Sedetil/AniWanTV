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
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import useScrollAnimation from "@/hooks/useScrollAnimation";

// Import flag images
import japanFlag from "@/assets/images/japan-flag.png";
import koreaFlag from "@/assets/images/korea-flag.png";
import chinaFlag from "@/assets/images/china-flag.png";
import { comicPath } from "@/lib/comicRoutes";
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

  // Function to get flag image based on comic type
  const getFlagImage = (type: string) => {
    switch (type) {
      case "Manga":
        return japanFlag;
      case "Manhwa":
        return koreaFlag;
      case "Manhua":
        return chinaFlag;
      default:
        return null;
    }
  };

  // Function for flag alt text
  const getFlagAltText = (type: string) => {
    switch (type) {
      case "Manga":
        return "Japan Flag";
      case "Manhwa":
        return "South Korea Flag";
      case "Manhua":
        return "China Flag";
      default:
        return "Flag";
    }
  };
  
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
                View All <i className="fas fa-arrow-right ml-1 text-xs"></i>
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
                  Latest Releases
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
                Latest Comics
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <ComicServerToggle className="ml-auto mr-4 hidden sm:flex" />
              <Link to="/comics" className="text-sm font-medium text-primary hover:underline flex items-center">
                View All <i className="fas fa-arrow-right ml-1 text-xs"></i>
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4 overflow-x-hidden">
              {latestComicsLoading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <Card key={index} className="overflow-hidden">
                      <CardContent className="p-0">
                        <Skeleton className="h-48 md:h-56 w-full" />
                        <div className="p-2 md:p-3">
                          <Skeleton className="h-4 w-3/4 mb-2" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      </CardContent>
                    </Card>
                  ))
                : latestComics?.comic_list.slice(0, 6).map((comic) => (
                    <Link
                      key={comic.url}
                      to={comicPath(comic.url)}
                      className="block"
                    >
                      <Card className="overflow-hidden hover:shadow-lg hover:scale-[1.02] transition-all duration-300 h-full bg-card/80 backdrop-blur-sm border border-muted/50">
                        <CardContent className="p-0 relative">
                          {/* Hot icon */}
                          {comic.is_hot && (
                            <span className="absolute top-2 left-2 bg-red-500 text-white rounded-full p-1 w-6 h-6 flex items-center justify-center z-10 shadow-md">
                              <i className="fas fa-fire-alt text-xs"></i>
                            </span>
                          )}
                          <div className="relative">
                            <img
                              src={comic.image_url}
                              alt={comic.title}
                              className="w-full h-48 md:h-56 object-cover"
                              loading="lazy"
                            />
                            {/* Gradient overlay */}
                            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-black/70 to-transparent"></div>
                            {/* Chapter info */}
                            <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center">
                              <span className="text-xs text-white font-medium px-2 py-1 bg-black/50 rounded-md">
                                {comic.latest_chapter}
                              </span>
                              <span className="text-xs text-white px-2 py-1 bg-black/50 rounded-md">
                                {comic.update_time}
                              </span>
                            </div>
                          </div>
                          <div className="p-3">
                            <h3 className="font-semibold line-clamp-1 mb-2 text-sm">
                              {comic.title}
                            </h3>
                            <div className="flex flex-wrap gap-2 text-xs">
                              <span className="flex items-center bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-md">
                                {getFlagImage(comic.type) && (
                                  <img
                                    src={getFlagImage(comic.type)}
                                    alt={getFlagAltText(comic.type)}
                                    className="w-4 h-3 mr-1 inline-block object-cover"
                                  />
                                )}
                                {comic.type}
                              </span>
                              {comic.is_colored && (
                                <span className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 px-2 py-1 rounded-md">
                                  Colored
                                </span>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
            </div>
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
                Popular Comics
                <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
              </h2>
              <Link to="/comics/popular" className="text-sm font-medium text-primary hover:underline flex items-center">
                View All <i className="fas fa-arrow-right ml-1 text-xs"></i>
              </Link>
            </div>

            <ScrollRow>
              {popularComicsLoading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <Card key={index} className={`overflow-hidden ${ROW_CARD}`}>
                      <CardContent className="p-0">
                        <Skeleton className="h-48 md:h-56 w-full" />
                        <div className="p-2 md:p-3">
                          <Skeleton className="h-4 w-3/4 mb-2" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      </CardContent>
                    </Card>
                  ))
                : popularComics?.slice(0, 12).map((comic) => (
                    <Link
                      key={comic.url}
                      to={comicPath(comic.url)}
                      className={ROW_CARD}
                    >
                      <Card className="overflow-hidden hover:shadow-lg hover:scale-[1.02] transition-all duration-300 h-full bg-card/80 backdrop-blur-sm border border-muted/50">
                        <CardContent className="p-0 relative">
                          {/* Rank badge */}
                          <span className="absolute top-2 left-2 bg-amber-500 text-white font-bold rounded-full w-7 h-7 flex items-center justify-center z-10 shadow-md text-xs">
                            #{comic.rank}
                          </span>
                          
                          <div className="relative">
                            <img
                              src={comic.image_url}
                              alt={comic.title}
                              className="w-full h-48 md:h-56 object-cover"
                              loading="lazy"
                            />
                            {/* Gradient overlay */}
                            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-black/70 to-transparent"></div>
                            
                            {/* Rating badge */}
                            <div className="absolute bottom-2 right-2 flex items-center bg-black/50 px-2 py-1 rounded-md">
                              <i className="fas fa-star text-yellow-400 mr-1 text-xs"></i>
                              <span className="text-xs font-medium text-white">{comic.rating}</span>
                            </div>
                          </div>
                          
                          <div className="p-3">
                            <h3 className="font-semibold line-clamp-1 mb-2 text-sm">
                              {comic.title}
                            </h3>
                            <div className="flex items-center text-xs text-muted-foreground">
                              <span className="flex min-w-0 items-center bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-md">
                                <i className="fas fa-user mr-1 text-xs"></i>
                                <span className="truncate">{comic.author || 'Unknown Author'}</span>
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
            </ScrollRow>
          </motion.section>

        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Index;