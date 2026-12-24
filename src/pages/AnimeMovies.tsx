import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { fetchAnimeMovies, type MovieSort } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";
import { Button } from "@/components/ui/button";

const SORTS: { value: MovieSort; label: string }[] = [
  { value: "popular", label: "Terpopuler" },
  { value: "score", label: "Skor Tertinggi" },
  { value: "newest", label: "Terbaru" },
];
const SORT_KEY = "aniwan.movieSort";

const readSort = (): MovieSort => {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return SORTS.find((s) => s.value === saved)?.value ?? "popular";
  } catch {
    return "popular";
  }
};

const AnimeMovies = () => {
  const [sort, setSort] = useState(readSort);
  // Nomor halaman di URL: kembali dari halaman detail tetap di halaman yang sama.
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  // Jumlah halaman terakhir yang diketahui: pagination tetap tampil selama halaman baru dimuat.
  const [totalPages, setTotalPages] = useState(1);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["animeMovies", sort, page],
    queryFn: () => fetchAnimeMovies(sort, page),
  });
  if (data && data.totalPages !== totalPages) setTotalPages(data.totalPages);

  const changeSort = (value: MovieSort) => {
    setSort(value);
    setParams({}, { replace: true });
    try {
      localStorage.setItem(SORT_KEY, value);
    } catch {
      // mode privat: berlaku sampai halaman ditutup
    }
  };

  const changePage = (value: number) => {
    setParams(value > 1 ? { page: String(value) } : {});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          <h1 className="text-2xl font-bold">Anime Movie</h1>
          <div className="flex flex-wrap gap-2 my-4" role="group" aria-label="Urutkan film">
            {SORTS.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={sort === value ? "default" : "secondary"}
                aria-pressed={sort === value}
                onClick={() => changeSort(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {isError ? (
            <div className="py-12 text-center space-y-4">
              <p className="text-muted-foreground">Daftar film belum bisa dimuat.</p>
              <Button variant="outline" onClick={() => refetch()}>Coba lagi</Button>
            </div>
          ) : (
            <AnimeGrid
              // Animasi masuk diulang untuk setiap daftar baru.
              key={`${sort}-${page}`}
              title={null}
              animeList={data?.movies ?? []}
              loading={isLoading}
              pagination={{ currentPage: page, totalPages, onPageChange: changePage }}
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AnimeMovies;
