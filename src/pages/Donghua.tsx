import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Tag } from "lucide-react";
import { useHistoryState } from "@/hooks/useScrollMemory";
import { useQuery } from "@tanstack/react-query";
import { fetchDonghuaCategory, fetchDonghuaHome, donghuaToCard, type DonghuaCategory } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Donghua memakai kartu, halaman detail (/anime/:id) dan halaman nonton yang
// sama dengan anime; ID-nya berprefix "donghua-".
const TABS = [
  { value: "recently-updated", label: "Rilis Terbaru" },
  { value: "most-popular", label: "Populer" },
  { value: "recommended", label: "Rekomendasi" },
] as const;
type TabValue = (typeof TABS)[number]["value"];

const Donghua = () => {
  const [tab, setTab] = useHistoryState<TabValue>("tab", "recently-updated");
  const [page, setPage] = useHistoryState("page", 1);
  // Jumlah halaman terakhir yang diketahui: pagination tetap tampil selama halaman baru dimuat.
  const [totalPages, setTotalPages] = useState(1);
  const isCategory = tab !== "recommended";

  // Tab berhalaman (sama seperti Anime Terbaru). Tanpa placeholderData: ganti
  // halaman menampilkan skeleton seperti saat halaman dibuka.
  const categoryQuery = useQuery({
    queryKey: ["donghuaCategory", tab, page],
    queryFn: () => fetchDonghuaCategory(tab as DonghuaCategory, page),
    enabled: isCategory,
  });
  // Rekomendasi: satu daftar dari beranda donghua.
  const homeQuery = useQuery({ queryKey: ["donghuaHome"], queryFn: fetchDonghuaHome, enabled: !isCategory });

  useEffect(() => {
    if (categoryQuery.data?.totalPages) setTotalPages(categoryQuery.data.totalPages);
  }, [categoryQuery.data]);

  const changeTab = (value: string) => {
    setTab(value as TabValue);
    setPage(1);
    setTotalPages(1);
  };

  const changePage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const label = TABS.find((t) => t.value === tab)?.label ?? "";
  const list = isCategory ? categoryQuery.data?.animes ?? [] : homeQuery.data?.mostFavoriteAnimes ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <Tabs value={tab} onValueChange={changeTab}>
              <TabsList>
                {TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Button asChild variant="outline">
              <Link to="/donghua/genre">
                <Tag className="mr-2 h-4 w-4" aria-hidden />
                Pilih genre
              </Link>
            </Button>
          </div>

          <AnimeGrid
            title={`Donghua · ${label}`}
            animeList={list.map(donghuaToCard)}
            loading={isCategory ? categoryQuery.isLoading : homeQuery.isLoading}
            pagination={
              isCategory
                ? {
                    currentPage: page,
                    totalPages,
                    onPageChange: changePage,
                  }
                : undefined
            }
            aspectRatio="portrait"
            viewType="grid"
          />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Donghua;
