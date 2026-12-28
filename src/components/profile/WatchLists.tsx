import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, EyeOff, Play } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchPublicLists, type PublicListItem, type PublicListKey } from "@/api/community";
import CoverImage from "@/components/CoverImage";
import { useCover } from "@/hooks/useCover";

const TABS: { key: PublicListKey; label: string; icon: React.ReactNode }[] = [
  { key: "watching", label: "Sedang Ditonton", icon: <Play className="h-4 w-4" /> },
  { key: "reading", label: "Sedang Dibaca", icon: <BookOpen className="h-4 w-4" /> },
  { key: "completed", label: "Selesai", icon: <CheckCircle2 className="h-4 w-4" /> },
];

const itemHref = (item: PublicListItem) =>
  item.type === "anime" ? `/anime/${encodeURIComponent(item.id)}` : `/comic/${encodeURIComponent(item.id)}`;

/** Daftar tontonan/bacaan seseorang di profilnya (seperti MyAnimeList). */
const WatchLists = ({ uid, isMe }: { uid: string; isMe: boolean }) => {
  const lists = useQuery({ queryKey: ["publicLists", uid], queryFn: () => fetchPublicLists(uid), staleTime: 60_000 });
  const [tab, setTab] = useState<PublicListKey>("watching");
  const data = lists.data;
  const items = data?.lists[tab] ?? [];

  return (
    <section className="mt-10" aria-labelledby="lists-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="lists-heading" className="text-xl md:text-2xl font-bold">Daftar Tontonan</h2>
        {isMe && (
          <Link to="/bookmarks" className="text-sm text-muted-foreground hover:text-primary">
            Atur di Bookmark
          </Link>
        )}
      </div>

      {data?.hidden ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <EyeOff className="h-4 w-4" />
          {isMe ? "Daftarmu disembunyikan dari orang lain. Ubah di halaman Profil." : "Pengguna ini menyembunyikan daftarnya."}
        </p>
      ) : (
        <>
          <div role="tablist" className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                  tab === t.key ? "bg-primary/15 text-primary ring-1 ring-primary/30" : "bg-muted/60 text-foreground/80 hover:text-foreground"
                )}
              >
                {t.icon}
                {t.label}
                <span className="tabular-nums opacity-70">{lists.isLoading ? "…" : data?.counts[t.key] ?? 0}</span>
              </button>
            ))}
          </div>

          {lists.isLoading ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[3/4] w-full rounded-lg" />
              ))}
            </div>
          ) : items.length ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {items.map((item) => (
                <ListCard key={`${item.type}:${item.id}`} item={item} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {lists.isError ? "Daftar belum bisa dimuat." : "Belum ada judul di daftar ini."}
            </p>
          )}
        </>
      )}
    </section>
  );
};

const ListCard = ({ item }: { item: PublicListItem }) => {
  const cover = useCover(item.type === "anime" ? "anime" : "comic", item.id, item.title, item.imageUrl);
  return (
    <Link to={itemHref(item)} className="group" aria-label={item.title}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        {cover.src ? (
          <CoverImage
            src={cover.src}
            alt=""
            onError={cover.onError}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            {item.type === "anime" ? <Play className="h-6 w-6" /> : <BookOpen className="h-6 w-6" />}
          </div>
        )}
        {item.lastProgress > 0 && (
          <span className="absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {item.type === "anime" ? "Ep" : "Ch"} {item.lastProgress}
          </span>
        )}
      </div>
      <p className="mt-1.5 line-clamp-2 text-xs font-medium group-hover:text-primary">{item.title}</p>
    </Link>
  );
};

export default WatchLists;
