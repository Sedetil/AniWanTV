import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchDonghuaHome, donghuaToCard } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Donghua memakai kartu, halaman detail (/anime/:id) dan halaman nonton yang
// sama dengan anime; ID-nya berprefix "donghua-".
const TABS = [
  { value: "latest", label: "Rilis Terbaru", pick: "latestEpisodeAnimes" },
  { value: "popular", label: "Populer Hari Ini", pick: "mostPopularAnimes" },
  { value: "recommended", label: "Rekomendasi", pick: "mostFavoriteAnimes" },
] as const;

const Donghua = () => {
  const [activeTab, setActiveTab] = useState<string>(TABS[0].value);
  const { data, isLoading } = useQuery({ queryKey: ["donghuaHome"], queryFn: fetchDonghuaHome });

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-24">
        <div className="container mx-auto px-4 py-8">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="mb-6">
              {TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {TABS.map((tab) => (
              <TabsContent key={tab.value} value={tab.value}>
                <AnimeGrid
                  title={`Donghua · ${tab.label}`}
                  animeList={(data?.[tab.pick] ?? []).map(donghuaToCard)}
                  loading={isLoading}
                  aspectRatio="portrait"
                  viewType="grid"
                />
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Donghua;
