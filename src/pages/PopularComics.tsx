import { useQuery } from "@tanstack/react-query";
import { fetchPopularComics } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeCardSkeleton from "@/components/AnimeCardSkeleton";
import ComicCard from "@/components/ComicCard";
import ComicServerToggle from "@/components/ComicServerToggle";
import { useComicProvider } from "@/hooks/useComicProvider";

const PopularComics = () => {
  const [comicProvider] = useComicProvider();
  const { data, isLoading } = useQuery({
    queryKey: ["popularComics", comicProvider],
    queryFn: () => fetchPopularComics(comicProvider),
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4 sm:mb-6 md:mb-8">
            <h1 className="text-2xl sm:text-2xl md:text-3xl font-bold">Komik Terpopuler</h1>
            <ComicServerToggle />
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 md:gap-4">
            {isLoading
              ? Array.from({ length: 10 }).map((_, i) => <AnimeCardSkeleton key={i} />)
              : data?.map((comic) => <ComicCard key={comic.url} comic={comic} />)}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PopularComics;