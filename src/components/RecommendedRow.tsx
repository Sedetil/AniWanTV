import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ContentType } from "@/api/community";
import AnimeCard from "@/components/AnimeCard";
import AnimeCardSkeleton from "@/components/AnimeCardSkeleton";
import ComicCard from "@/components/ComicCard";
import ScrollRow, { ROW_CARD } from "@/components/ScrollRow";
import TypeTabs from "@/components/community/TypeTabs";
import { useAuth } from "@/contexts/AuthContext";
import { useComicProvider } from "@/hooks/useComicProvider";
import { useContinueList } from "@/hooks/useContinueList";
import { useBookmarkState } from "@/services/bookmarks";
import { knownTitles, MOST_PICKS, recommendAnime, recommendComics, seedsOf, titleKey } from "@/services/recommendations";

/** Terakhir kali ada isinya? Kalau tidak, tempatnya tidak disiapkan selama memuat. */
const SEEN_KEY = "aniwan.hasRecommended";
const hadItems = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

const STALE = 30 * 60_000;

/**
 * "Rekomendasi untukmu": judul baru yang mirip dengan yang terakhir ditonton atau dibaca akun ini,
 * di web maupun aplikasi. Tidak tampil untuk tamu dan akun yang belum punya riwayat.
 */
const RecommendedRow = () => {
  const { user } = useAuth();
  // `key`: isi milik satu akun tidak terbawa ke akun berikutnya.
  return user ? <Row key={user.uid} uid={user.uid} /> : null;
};

const Row = ({ uid }: { uid: string }) => {
  const client = useQueryClient();
  const [type, setType] = useState<ContentType>("anime");
  const [provider] = useComicProvider();
  const history = useContinueList();
  const bookmarks = useBookmarkState();

  // Keduanya menentukan patokannya; menunggu dulu supaya tidak dihitung dua kali.
  const ready = !history.isLoading && bookmarks.status !== "loading" && bookmarks.status !== "guest";
  const known = useMemo(
    () => ({
      anime: knownTitles("anime", history.data ?? [], bookmarks.items),
      komik: knownTitles("komik", history.data ?? [], bookmarks.items),
    }),
    [history.data, bookmarks.items]
  );
  const seeds = { anime: seedsOf(known.anime), komik: seedsOf(known.komik) };

  // Kuncinya memuat patokannya: dihitung ulang hanya bila yang terakhir ditonton berubah.
  const anime = useQuery({
    queryKey: ["recommended", uid, "anime", ...seeds.anime],
    queryFn: () => recommendAnime(client, seeds.anime),
    enabled: ready && seeds.anime.length > 0,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
  const komik = useQuery({
    queryKey: ["recommended", uid, "komik", provider, ...seeds.komik],
    queryFn: () => recommendComics(client, seeds.komik, provider),
    enabled: ready && seeds.komik.length > 0,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });

  const lists = useMemo(() => {
    const fresh = <T extends { url: string }>(items: T[] | undefined, seen: string[]) => {
      const keys = new Set(seen.map(titleKey));
      return (items ?? []).filter((i) => !keys.has(titleKey(i.url))).slice(0, MOST_PICKS);
    };
    return { anime: fresh(anime.data, known.anime), komik: fresh(komik.data, known.komik) };
  }, [anime.data, komik.data, known]);

  const loading = !ready || anime.isLoading || komik.isLoading;
  const empty = !lists.anime.length && !lists.komik.length;
  const [reserve] = useState(hadItems);
  useEffect(() => {
    if (loading) return;
    try {
      localStorage.setItem(SEEN_KEY, empty ? "0" : "1");
    } catch {
      // mode privat
    }
  }, [loading, empty]);

  if (empty && !(loading && reserve)) return null;
  const shown: ContentType = lists[type].length ? type : lists.anime.length ? "anime" : lists.komik.length ? "komik" : type;

  return (
    <section aria-labelledby="recommended-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="recommended-heading" className="text-2xl md:text-3xl font-bold relative">
            Rekomendasi untukmu
            <span className="absolute -bottom-2 left-0 w-16 h-1 bg-primary rounded-full"></span>
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">Mirip dengan yang terakhir kamu tonton dan baca.</p>
        </div>
        <TypeTabs value={shown} onChange={setType} disabled={(t) => !loading && !lists[t].length} />
      </div>

      {/* `key`: ganti jenis mulai lagi dari kartu pertama. */}
      <ScrollRow key={shown}>
        {empty
          ? Array.from({ length: 6 }).map((_, i) => <AnimeCardSkeleton key={i} className={ROW_CARD} />)
          : shown === "anime"
            ? lists.anime.map((item) => (
                <div key={item.url} className={ROW_CARD}>
                  <AnimeCard anime={item} />
                </div>
              ))
            : lists.komik.map((item) => (
                <div key={item.url} className={ROW_CARD}>
                  <ComicCard comic={item} />
                </div>
              ))}
      </ScrollRow>
    </section>
  );
};

export default RecommendedRow;
