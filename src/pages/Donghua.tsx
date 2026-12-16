import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader } from "lucide-react";
import { fetchDonghuaCategory, fetchDonghuaHome, donghuaToCard, type DonghuaCategory } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";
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
  const [tab, setTab] = useState<TabValue>("recently-updated");
  const [page, setPage] = useState(1);
  const [isChangingPage, setIsChangingPage] = useState(false);
  const isCategory = tab !== "recommended";

  // Tab berhalaman (sama seperti Anime Terbaru).
  const categoryQuery = useQuery({
    queryKey: ["donghuaCategory", tab, page],
    queryFn: () => fetchDonghuaCategory(tab as DonghuaCategory, page),
    enabled: isCategory,
    placeholderData: (previous) => previous,
  });
  // Rekomendasi: satu daftar dari beranda donghua.
  const homeQuery = useQuery({ queryKey: ["donghuaHome"], queryFn: fetchDonghuaHome, enabled: !isCategory });

  useEffect(() => setIsChangingPage(false), [categoryQuery.data]);

  const changeTab = (value: string) => {
    setTab(value as TabValue);
    setPage(1);
  };

  const changePage = (next: number) => {
    setIsChangingPage(true);
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const label = TABS.find((t) => t.value === tab)?.label ?? "";
  const list = isCategory ? categoryQuery.data?.animes ?? [] : homeQuery.data?.mostFavoriteAnimes ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-24">
        <div className="container mx-auto px-4 py-8 relative">
          {isChangingPage && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center z-10 rounded-md">
              <div className="flex flex-col items-center gap-2">
                <Loader className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm text-foreground font-medium">Memuat halaman {page}...</p>
              </div>
            </div>
          )}

          <Tabs value={tab} onValueChange={changeTab} className="w-full">
            <TabsList className="mb-6">
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <AnimeGrid
            title={`Donghua · ${label}`}
            animeList={list.map(donghuaToCard)}
            loading={isCategory ? categoryQuery.isLoading : homeQuery.isLoading}
            pagination={
              isCategory
                ? {
                    currentPage: page,
                    totalPages: categoryQuery.data?.totalPages || 1,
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
