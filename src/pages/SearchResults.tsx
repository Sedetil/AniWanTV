import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { searchAnime, searchComics, searchDonghua, donghuaToCard } from "@/api/animeApi";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";
import { toast } from "sonner";
import { useComicProvider } from "@/hooks/useComicProvider";
import { usePageTitle } from "@/hooks/usePageTitle";

const SearchResults = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const initialQuery = searchParams.get("q") || "";
  const [comicProvider] = useComicProvider();
  usePageTitle(initialQuery ? `Cari "${initialQuery}"` : "Pencarian");

  const { data: animeData, isLoading: isLoadingAnime } = useQuery({
    queryKey: ["searchAnime", initialQuery],
    queryFn: () => searchAnime(initialQuery).then((res) => res.animes),
    enabled: !!initialQuery,
  });

  const { data: comicData, isLoading: isLoadingComics } = useQuery({
    queryKey: ["searchComics", initialQuery, comicProvider],
    queryFn: () => searchComics(initialQuery, comicProvider),
    enabled: !!initialQuery,
  });

  const { data: donghuaData, isLoading: isLoadingDonghua } = useQuery({
    queryKey: ["searchDonghua", initialQuery],
    queryFn: () => searchDonghua(initialQuery).then((res) => res.animes),
    enabled: !!initialQuery,
  });

  useEffect(() => {
    const query = searchParams.get("q") || "";
    setSearchQuery(query);
  }, [searchParams]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();

    if (searchQuery.trim()) {
      setSearchParams({ q: searchQuery });
    } else {
      toast.error("Ketik judul yang ingin dicari");
    }
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchParams({});
  };

  const transformedAnimeResults = animeData
    ? animeData.map((anime) => ({
        title: anime.name,
        url: `/anime/${anime.id}`,
        image_url: anime.poster,
        rating: anime.rating || "N/A",
        rank: "N/A",
        episode: anime.episodes?.sub || anime.episodes?.dub ? `Eps ${anime.episodes.sub || anime.episodes.dub}` : "N/A",
        views: "N/A",
        duration: anime.duration || "N/A",
      }))
    : [];

  const transformedComicResults = comicData
    ? comicData.map((comic) => ({
        ...comic,
        // Pertahankan rating asli jika ada, gunakan "N/A" hanya jika tidak ada
        rating: comic.rating || "N/A",
        rank: comic.rank || "N/A",
        episode: comic.episode || "N/A",
        views: comic.views || "N/A",
        duration: comic.duration || "N/A",
        type: "comic" as const,
      }))
    : [];

  const transformedDonghuaResults = (donghuaData ?? []).map(donghuaToCard);

  const isLoading = isLoadingAnime || isLoadingComics || isLoadingDonghua;
  const hasResults = (animeData?.length || 0) + (comicData?.length || 0) + (donghuaData?.length || 0) > 0;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-24 pb-safe-area md:pb-0">
        <div className="container mx-auto px-4 py-8 space-y-8 overflow-x-hidden">
          <form onSubmit={handleSearch} className="flex gap-2 max-w-xl mx-auto">
            <div className="relative flex-1">
              <Input
                type="text"
                placeholder="Cari anime, komik, donghua..."
                value={searchQuery}
                // Dibuka dari ikon cari: langsung bisa mengetik.
                autoFocus={!initialQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-8"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button type="submit">
              <Search className="h-4 w-4 mr-2" />
              Cari
            </Button>
          </form>

          {initialQuery && (
            <div className="space-y-8">
              {/* Anime Results */}
              <AnimeGrid
                title={<h2 className="text-2xl font-bold">Anime</h2>}
                animeList={transformedAnimeResults}
                loading={isLoadingAnime}
                aspectRatio="portrait"
                viewType="grid"
              />

              {/* Comic Results */}
              <AnimeGrid
                title={<h2 className="text-2xl font-bold">Komik</h2>}
                animeList={transformedComicResults}
                loading={isLoadingComics}
                aspectRatio="portrait"
                viewType="grid"
              />

              {/* Donghua Results */}
              <AnimeGrid
                title={<h2 className="text-2xl font-bold">Donghua</h2>}
                animeList={transformedDonghuaResults}
                loading={isLoadingDonghua}
                aspectRatio="portrait"
                viewType="grid"
              />
            </div>
          )}

          {/* No results message */}
          {!isLoading && initialQuery && !hasResults && (
            <div className="text-center py-12">
              <h2 className="text-xl font-semibold mb-2">Tidak ada hasil</h2>
              <p className="text-muted-foreground mb-6">
                Anime, komik, atau donghua "{initialQuery}" tidak ditemukan. Coba ejaan lain atau
                kata yang lebih pendek.
              </p>
              <Link to="/">
                <Button variant="outline">Kembali ke beranda</Button>
              </Link>
            </div>
          )}

          {/* No search query message */}
          {!initialQuery && (
            <div className="text-center py-12">
              <h2 className="text-xl font-semibold mb-2">Cari judul</h2>
              <p className="text-muted-foreground">
                Ketik judul anime, komik, atau donghua yang ingin kamu cari.
              </p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default SearchResults;