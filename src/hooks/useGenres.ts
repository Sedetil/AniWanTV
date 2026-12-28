import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAnimeGenres, fetchComicGenres, fetchDonghuaGenres, type GenreOption } from "@/api/animeApi";
import { useComicProvider } from "@/hooks/useComicProvider";

export type GenreKind = "anime" | "donghua" | "comic";

export const GENRE_PATHS: Record<GenreKind, string> = {
  anime: "/genre",
  donghua: "/donghua/genre",
  comic: "/comics/genre",
};

export const genrePath = (kind: GenreKind, slug: string) => `${GENRE_PATHS[kind]}/${encodeURIComponent(slug)}`;

/** "Boys' Love" → "boys-love". Server 2 menambahkan "-genre" pada sebagian slug ("josei-genre"). */
const genreKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$|-genre$/g, "");

/** Cari genre dari slug atau nama; penulisannya berbeda antar server. */
export const findGenre = (genres: GenreOption[] | undefined, value: string) => {
  const key = genreKey(value);
  return genres?.find((g) => g.slug === value) ?? genres?.find((g) => genreKey(g.slug) === key || genreKey(g.name) === key);
};

/** Daftar genre; untuk komik mengikuti server yang dipilih. */
export const useGenres = (kind: GenreKind) => {
  const [provider] = useComicProvider();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["genres", kind, kind === "comic" ? provider : null],
    queryFn: () =>
      kind === "anime"
        ? fetchAnimeGenres(queryClient.getQueryData(["animeHome"]))
        : kind === "donghua"
          ? fetchDonghuaGenres()
          : fetchComicGenres(provider),
    staleTime: 60 * 60 * 1000,
  });
};
