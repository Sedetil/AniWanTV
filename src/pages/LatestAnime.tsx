import { useEffect, useState } from "react";
import { useHistoryState } from "@/hooks/useScrollMemory";
import { useQuery } from "@tanstack/react-query";
import { fetchLatestAnime } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";

const LatestAnime = () => {
  const [currentPage, setCurrentPage] = useHistoryState("page", 1);
  // Jumlah halaman terakhir yang diketahui: pagination tetap tampil selama halaman baru dimuat.
  const [totalPages, setTotalPages] = useState(1);

  // Tanpa placeholderData: ganti halaman menampilkan skeleton seperti saat halaman dibuka.
  const { data, isLoading } = useQuery({
    queryKey: ["latestAnime", currentPage],
    queryFn: () => fetchLatestAnime(currentPage),
  });

  useEffect(() => {
    if (data?.total_pages) setTotalPages(data.total_pages);
  }, [data]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          <AnimeGrid
            title="Latest Anime Releases"
            animeList={data?.anime_list || []}
            loading={isLoading}
            pagination={{
              currentPage,
              totalPages,
              onPageChange: handlePageChange,
            }}
            aspectRatio="portrait"
            viewType="grid"
          />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default LatestAnime;
