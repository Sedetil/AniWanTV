import { useQuery } from "@tanstack/react-query";
import { fetchLatestComics } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useHistoryState } from "@/hooks/useScrollMemory";
import { Button } from "@/components/ui/button";
import AnimeCardSkeleton from "@/components/AnimeCardSkeleton";
import ComicCard from "@/components/ComicCard";
import ComicServerToggle from "@/components/ComicServerToggle";
import { useComicProvider } from "@/hooks/useComicProvider";
import { useAuth } from "@/contexts/AuthContext";

const LatestComics = () => {
  const [comicProvider] = useComicProvider();
  const { user } = useAuth();
  const [page, setPage] = useHistoryState("page", 1);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["latestComics", user?.uid ?? "guest", page, comicProvider],
    queryFn: () => fetchLatestComics(page, comicProvider),
  });

  // Fungsi untuk menangani perubahan halaman
  const handlePageChange = (newPage) => {
    if (newPage > 0 && newPage <= (data?.total_pages || 1)) {
      setPage(newPage);
      // Scroll ke atas halaman
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Fungsi untuk membuat array halaman yang akan ditampilkan
  const getPagination = () => {
    const totalPages = data?.total_pages || 1;
    const currentPage = page;
    let pages = [];
    
    // Selalu tampilkan halaman pertama
    pages.push(1);
    
    // Kalkulasi rentang halaman yang akan ditampilkan
    let start = Math.max(2, currentPage - 2);
    let end = Math.min(totalPages - 1, currentPage + 2);
    
    // Tambahkan ellipsis jika ada jarak dari halaman pertama
    if (start > 2) {
      pages.push('...');
    }
    
    // Tambahkan halaman di tengah
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    // Tambahkan ellipsis jika ada jarak ke halaman terakhir
    if (end < totalPages - 1) {
      pages.push('...');
    }
    
    // Selalu tampilkan halaman terakhir jika lebih dari 1
    if (totalPages > 1) {
      pages.push(totalPages);
    }
    
    return pages;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4 sm:mb-6 md:mb-8">
            <h1 className="text-2xl sm:text-2xl md:text-3xl font-bold">Komik Terbaru</h1>
            <ComicServerToggle />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 md:gap-4">
            {isLoading
              ? Array.from({ length: 10 }).map((_, i) => <AnimeCardSkeleton key={i} />)
              : data?.comic_list.map((comic) => <ComicCard key={comic.url} comic={comic} />)}
          </div>

          {/* Pagination */}
          {data && data.total_pages > 1 && (
            <div className="flex flex-wrap justify-center items-center gap-1 sm:gap-2 mt-6 sm:mt-8">
              {/* Tampilkan tombol Previous hanya jika tidak berada di halaman 1 */}
              {page > 1 && (
                <Button
                  onClick={() => handlePageChange(page - 1)}
                  disabled={isFetching}
                  variant="outline"
                  size="sm"
                  className="text-xs sm:text-sm px-2 py-1 sm:px-3 sm:py-1"
                >
                  &lt; Sebelumnya
                </Button>
              )}
              
              {getPagination().map((pageNum, index) => (
                pageNum === '...' ? (
                  <span key={`ellipsis-${index}`} className="mx-1">...</span>
                ) : (
                  <Button
                    key={`page-${pageNum}`}
                    onClick={() => handlePageChange(pageNum)}
                    disabled={isFetching}
                    variant={pageNum === page ? "default" : "outline"}
                    size="sm"
                    className="min-w-6 sm:min-w-8 text-xs sm:text-sm px-2 py-1 sm:px-3 sm:py-1"
                  >
                    {pageNum}
                  </Button>
                )
              ))}
              
              {/* Tampilkan tombol Next hanya jika tidak berada di halaman terakhir */}
              {page < data.total_pages && (
                <Button
                  onClick={() => handlePageChange(page + 1)}
                  disabled={isFetching}
                  variant="outline"
                  size="sm"
                  className="text-xs sm:text-sm px-2 py-1 sm:px-3 sm:py-1"
                >
                  Berikutnya &gt;
                </Button>
              )}
            </div>
          )}
          
          <div className="text-center text-xs sm:text-sm text-muted-foreground mt-3 sm:mt-4">
            {data && `Halaman ${page} dari ${data.total_pages}`}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default LatestComics;