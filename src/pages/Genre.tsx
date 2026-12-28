import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { fetchGenreAnimes, fetchGenreComics, fetchGenreDonghua, type GenreOption } from "@/api/animeApi";
import AnimeCardSkeleton from "@/components/AnimeCardSkeleton";
import AnimeGrid from "@/components/AnimeGrid";
import ComicCard from "@/components/ComicCard";
import ComicServerToggle from "@/components/ComicServerToggle";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PageNumbers from "@/components/PageNumbers";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useComicProvider } from "@/hooks/useComicProvider";
import { findGenre, GENRE_PATHS, genrePath, useGenres, type GenreKind } from "@/hooks/useGenres";
import { usePageTitle } from "@/hooks/usePageTitle";

const KINDS: { kind: GenreKind; label: string }[] = [
  { kind: "anime", label: "Anime" },
  { kind: "donghua", label: "Donghua" },
  { kind: "comic", label: "Komik" },
];

const Message = ({ text, onRetry }: { text: string; onRetry?: () => void }) => (
  <div className="py-12 text-center space-y-4">
    <p className="text-muted-foreground">{text}</p>
    {onRetry && (
      <Button variant="outline" onClick={onRetry}>
        Coba lagi
      </Button>
    )}
  </div>
);

/** Semua genre (/genre, /donghua/genre, /comics/genre). */
const GenreIndex = ({ kind }: { kind: GenreKind }) => {
  const { data, isLoading, refetch } = useGenres(kind);
  usePageTitle(`Genre ${KINDS.find((k) => k.kind === kind)?.label}`);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">Genre</h1>
        {kind === "comic" && <ComicServerToggle />}
      </div>
      <nav className="flex flex-wrap gap-2 my-4" aria-label="Jenis tontonan dan bacaan">
        {KINDS.map((k) => (
          <Button key={k.kind} asChild size="sm" variant={k.kind === kind ? "default" : "secondary"}>
            <Link to={GENRE_PATHS[k.kind]} aria-current={k.kind === kind ? "page" : undefined}>
              {k.label}
            </Link>
          </Button>
        ))}
      </nav>
      {!isLoading && !data?.length ? (
        <Message text="Daftar genre belum bisa dimuat." onRetry={refetch} />
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
          {isLoading
            ? Array.from({ length: 24 }, (_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)
            : data?.map((g) => (
                <li key={g.slug}>
                  <Link
                    to={genrePath(kind, g.slug)}
                    className="flex h-full min-h-12 items-center rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {g.name}
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </>
  );
};

/** Judul satu genre, dengan nomor halaman di alamatnya (?page=2). */
const GenreList = ({ kind, slug }: { kind: GenreKind; slug: string }) => {
  const navigate = useNavigate();
  const [provider] = useComicProvider();
  const server = kind === "comic" ? provider : undefined;
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  // Jumlah halaman terakhir yang diketahui: pagination tetap tampil selama halaman baru dimuat.
  const [totalPages, setTotalPages] = useState(1);

  const genres = useGenres(kind);
  const genre: GenreOption | undefined = findGenre(genres.data, slug);
  // Daftar genre gagal dimuat: tetap coba slug dari alamatnya.
  const target = genre?.slug ?? (genres.isError ? slug : undefined);
  const missing = genres.isSuccess && !genre;

  const animes = useQuery({
    queryKey: ["genre", kind, target, page],
    queryFn: () => (kind === "donghua" ? fetchGenreDonghua(target!, page) : fetchGenreAnimes(target!, page)),
    enabled: kind !== "comic" && Boolean(target),
  });
  const comics = useQuery({
    queryKey: ["genre", kind, target, page, server],
    queryFn: () => fetchGenreComics(target!, page, server),
    enabled: kind === "comic" && Boolean(target),
  });
  const active = kind === "comic" ? comics : animes;
  const loading = !missing && active.isPending;
  if (active.data && active.data.totalPages !== totalPages) setTotalPages(active.data.totalPages);

  // Ganti server komik: isinya berbeda, mulai lagi dari halaman pertama.
  const lastServer = useRef(server);
  useEffect(() => {
    if (lastServer.current === server) return;
    lastServer.current = server;
    setParams({}, { replace: true });
  }, [server, setParams]);

  const changePage = (value: number) => {
    setParams(value > 1 ? { page: String(value) } : {});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const kindLabel = KINDS.find((k) => k.kind === kind)?.label ?? "";
  const name = genre?.name ?? slug.replace(/-/g, " ");
  usePageTitle(`${kindLabel} Genre ${name}`);

  return (
    <>
      <Link
        to={GENRE_PATHS[kind]}
        className="inline-flex items-center text-sm text-muted-foreground transition-colors hover:text-primary"
      >
        <ChevronLeft className="mr-1 h-4 w-4" aria-hidden />
        Semua genre
      </Link>
      <div className="mt-2 mb-4 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold capitalize">{`${kindLabel} · ${name}`}</h1>
        <div className="flex flex-wrap items-start gap-3">
          {kind === "comic" && <ComicServerToggle />}
          {Boolean(genres.data?.length) && (
            <Select value={genre?.slug ?? ""} onValueChange={(next) => navigate(genrePath(kind, next))}>
              <SelectTrigger className="w-44" aria-label="Ganti genre">
                <SelectValue placeholder="Ganti genre" />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {genres.data?.map((g) => (
                  <SelectItem key={g.slug} value={g.slug}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>
      {missing ? (
        <Message text={kind === "comic" ? "Genre ini tidak ada di server yang kamu pilih." : "Genre ini tidak ditemukan."} />
      ) : active.isError ? (
        <Message text="Daftar judul belum bisa dimuat." onRetry={active.refetch} />
      ) : !loading && active.data?.items.length === 0 ? (
        <Message text="Belum ada judul di genre ini." onRetry={active.refetch} />
      ) : kind === "comic" ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 md:gap-4">
            {loading
              ? Array.from({ length: 10 }, (_, i) => <AnimeCardSkeleton key={i} />)
              : // Tanpa chapter_url kartu membuka halaman detail, bukan langsung chapter terbaru.
                comics.data?.items.map((comic) => <ComicCard key={comic.url} comic={{ ...comic, chapter_url: "" }} />)}
          </div>
          <PageNumbers currentPage={page} totalPages={totalPages} onPageChange={changePage} disabled={loading} />
        </>
      ) : (
        <AnimeGrid
          // Animasi masuk diulang untuk setiap daftar baru.
          key={page}
          title={null}
          animeList={animes.data?.items ?? []}
          loading={loading}
          pagination={{ currentPage: page, totalPages, onPageChange: changePage }}
        />
      )}
    </>
  );
};

const Genre = ({ kind }: { kind: GenreKind }) => {
  const { slug } = useParams();
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 sm:pt-20 md:pt-24">
        <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
          {slug ? <GenreList kind={kind} slug={slug} /> : <GenreIndex kind={kind} />}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Genre;
