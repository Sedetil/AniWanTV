import { useQuery } from "@tanstack/react-query";
import { fetchAnimeAboutInfo, fetchComicDetails } from "@/api/animeApi";
import { known } from "@/lib/comicInfo";

/** Satu slide banner beranda. Info yang tidak dikirim sumbernya dikosongkan. */
export interface HeroItem {
  kind: "anime" | "comic";
  /** ID anime atau URL komik di sumbernya; dipakai mengambil genre & sinopsis. */
  id: string;
  title: string;
  url: string;
  image: string;
  rating?: string | null;
  /** Keterangan singkat di bawah judul: tahun, jenis, jumlah episode. */
  facts: string[];
  description?: string;
}

/**
 * Genre & sinopsis satu slide, diambil hanya saat slide itu (atau slide sebelumnya) tampil.
 * Kunci query sama dengan halaman detail, jadi halaman itu langsung terbuka saat diklik.
 */
export const useHeroDetails = (item: HeroItem | undefined) => {
  const anime = useQuery({
    queryKey: ["animeInfo", item?.id],
    queryFn: () => fetchAnimeAboutInfo(item!.id),
    enabled: item?.kind === "anime",
  });
  const comic = useQuery({
    queryKey: ["comicDetails", item?.id],
    queryFn: () => fetchComicDetails(item!.id),
    enabled: item?.kind === "comic",
  });

  if (item?.kind === "comic") {
    return {
      loading: comic.isLoading,
      genres: comic.data?.genres ?? [],
      description: known(comic.data?.synopsis) ?? "",
      rating: known(comic.data?.rating),
    };
  }
  return {
    loading: anime.isLoading,
    genres: anime.data?.anime.moreInfo.genres ?? [],
    // Sinopsis halaman detail berbahasa Indonesia; yang dari beranda berbahasa Inggris.
    description: known(anime.data?.anime.info.description) ?? item?.description ?? "",
    rating: known(item?.rating) ?? known(anime.data?.anime.moreInfo.malscore),
  };
};
