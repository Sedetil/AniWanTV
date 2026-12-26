import { useEffect } from "react";

const SITE = "AniWanTV";
const DEFAULT_TITLE = "AniWanTV - Nonton Anime Subtitle Indonesia | Streaming Anime Gratis";

const ROUTE_TITLES: Record<string, string> = {
  "/latest": "Anime Terbaru",
  "/latest-anime": "Anime Terbaru",
  "/top": "Top Anime",
  "/movies": "Anime Movie",
  "/search": "Pencarian",
  "/schedule": "Jadwal Rilis Anime",
  "/donghua": "Donghua",
  "/login": "Masuk",
  "/comics": "Komik Terbaru",
  "/latest-comics": "Komik Terbaru",
  "/comics/popular": "Komik Terpopuler",
  "/bookmarks": "Bookmark",
  "/chat": "Obrolan Komunitas",
  "/profile": "Profil",
  "/koleksi": "Koleksi",
};

const setTitle = (title?: string | null) => {
  document.title = title ? `${title} | ${SITE}` : DEFAULT_TITLE;
};

/** Judul tab menurut alamat; halaman detail, nonton, dan baca melengkapinya lewat usePageTitle. */
export const useRouteTitle = (pathname: string) => {
  useEffect(() => setTitle(ROUTE_TITLES[pathname]), [pathname]);
};

/** Judul tab dari isi halaman (mis. judul anime). Kosong = biarkan judul bawaan alamatnya. */
export const usePageTitle = (title?: string | null) => {
  useEffect(() => {
    if (title) setTitle(title);
  }, [title]);
};
