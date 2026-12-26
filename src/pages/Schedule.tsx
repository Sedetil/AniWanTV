import { useEffect, useRef } from "react";
import { useHistoryState } from "@/hooks/useScrollMemory";
import { useQueries, useQuery } from "@tanstack/react-query";
import { fetchAnimeAboutInfo, fetchReleaseSchedule } from "@/api/animeApi";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnimeGrid from "@/components/AnimeGrid";
import { Button } from "@/components/ui/button";
import { Calendar, Clock } from "lucide-react";

const Schedule = () => {
  const [selectedDay, setSelectedDay] = useHistoryState("day", getCurrentDay);

  function getCurrentDay() {
    const days = [
      "Minggu",
      "Senin",
      "Selasa",
      "Rabu",
      "Kamis",
      "Jumat",
      "Sabtu",
    ];
    const today = new Date().getDay();
    return days[today].toLowerCase();
  }

  const { data, isLoading } = useQuery({
    queryKey: ["releaseSchedule", selectedDay],
    queryFn: () => fetchReleaseSchedule(selectedDay),
  });

  // Di HP deretan hari bisa digulir: hari terpilih dibawa ke tengah.
  const daysRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = daysRef.current;
    const active = row?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!row || !active) return;
    const offset = active.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollLeft += offset - (row.clientWidth - active.offsetWidth) / 2;
  }, [selectedDay]);

  // API jadwal tidak mengirim poster; seperti app (AnimeImageFetcher), poster
  // diambil dari detail anime. Cache-nya dipakai bersama halaman detail.
  const schedule = data?.schedule ?? [];
  const details = useQueries({
    queries: schedule.map((anime) => ({
      queryKey: ["animeInfo", anime.id],
      queryFn: () => fetchAnimeAboutInfo(anime.id),
      staleTime: 30 * 60 * 1000,
      retry: 1,
    })),
  });

  const formatAnimeData = () =>
    schedule.map((anime, i) => {
      const detail = details[i];
      const info = detail?.data?.anime?.info;
      return {
        title: anime.title,
        url: anime.url,
        image_url: info?.poster || "",
        imageLoading: !!detail?.isLoading,
        rating: anime.rating,
        episode: anime.episode,
        time: anime.time,
        duration: info?.stats?.type || anime.type || "TV",
        rank: null,
      };
    });

  const availableDays =
    data?.available_days?.length > 0
      ? data.available_days
      : ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Calendar className="w-6 h-6 text-primary" />
              <h1 className="text-3xl font-bold">Jadwal Rilis Anime</h1>
            </div>

            <p className="text-muted-foreground mb-6">
              Pilih hari untuk melihat anime yang akan tayang. Jam mengikuti waktu di perangkatmu.
            </p>

            <div ref={daysRef} className="flex overflow-x-auto pb-2 mb-6 md:flex-wrap gap-2">
              {availableDays.map((day) => (
                <Button
                  key={day}
                  aria-pressed={selectedDay.toLowerCase() === day.toLowerCase()}
                  variant={
                    selectedDay.toLowerCase() === day.toLowerCase()
                      ? "default"
                      : "outline"
                  }
                  onClick={() => setSelectedDay(day.toLowerCase())}
                  className="min-w-20 rounded-full"
                >
                  {day}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" />
                <h2 className="text-xl font-semibold">
                  Anime Rilis Hari{" "}
                  <span className="text-primary">
                    {selectedDay.charAt(0).toUpperCase() + selectedDay.slice(1)}
                  </span>
                </h2>
              </div>

              <span className="text-sm text-muted-foreground">
                {formatAnimeData().length} anime
              </span>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {[...Array(12)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="bg-muted rounded-md aspect-[2/3] mb-2"></div>
                    <div className="bg-muted h-4 rounded mb-2"></div>
                    <div className="bg-muted h-3 rounded w-2/3"></div>
                  </div>
                ))}
              </div>
            ) : (
              <AnimeGrid
                title="Jadwal Rilis Anime"
                animeList={formatAnimeData()}
                loading={false}
                aspectRatio="portrait"
                viewType="grid"
              />
            )}

            {!isLoading && (!data?.schedule || data.schedule.length === 0) && (
              <div className="py-12 text-center">
                <div className="inline-flex justify-center items-center rounded-full bg-muted p-6 mb-4">
                  <Calendar className="w-10 h-10 text-muted-foreground" />
                </div>
                <p className="text-xl font-medium text-muted-foreground">
                  Tidak ada anime yang dijadwalkan untuk hari {selectedDay}
                </p>
                <p className="mt-2 text-muted-foreground">
                  Silakan pilih hari lain untuk melihat jadwal anime
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Schedule;
