import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fetchSearchSuggestions, searchComics, searchDonghua } from "@/api/animeApi";
import { useDebounce } from "@/hooks/useDebounce";
import { useComicProvider } from "@/hooks/useComicProvider";
import { comicPath } from "@/lib/comicRoutes";

interface ResultItem {
  key: string;
  title: string;
  image: string;
  path: string;
}

/** URL animexin → route /donghua/... */
const donghuaPath = (url: string) => `/donghua${url.replace(/^https?:\/\/[^/]+/, "")}`;

/** Kotak pencarian dengan dropdown hasil (anime, komik, donghua). */
const SearchBox = ({ className, onNavigate }: { className?: string; onNavigate?: () => void }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const debounced = useDebounce(query.trim(), 300);
  const [comicProvider] = useComicProvider();
  const enabled = debounced.length > 2;

  const anime = useQuery({
    queryKey: ["suggestAnime", debounced],
    queryFn: () => fetchSearchSuggestions(debounced),
    enabled,
  });
  // searchComics/searchDonghua mengembalikan [] bila gagal (tanpa toast).
  const comics = useQuery({
    queryKey: ["searchComics", debounced, comicProvider],
    queryFn: () => searchComics(debounced, comicProvider),
    enabled,
  });
  const donghua = useQuery({
    queryKey: ["searchDonghua", debounced],
    queryFn: () => searchDonghua(debounced),
    enabled,
  });

  const sections: { label: string; items: ResultItem[] }[] = [
    {
      label: "Anime",
      items: (anime.data ?? []).map((a) => ({ key: a.id, title: a.name, image: a.poster, path: `/anime/${a.id}` })),
    },
    {
      label: "Komik",
      items: (comics.data ?? []).map((c) => ({ key: c.url, title: c.title, image: c.image_url, path: comicPath(c.url) })),
    },
    {
      label: "Donghua",
      items: (donghua.data ?? []).map((d) => ({ key: d.url, title: d.title, image: d.image, path: donghuaPath(d.url) })),
    },
  ].filter((s) => s.items.length > 0);

  const reset = () => {
    setQuery("");
    setFocused(false);
    onNavigate?.();
  };

  const go = (path: string) => {
    navigate(path);
    reset();
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) go(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className={cn("relative", className)}>
      <form onSubmit={onSubmit} className="relative">
        <Input
          type="search"
          placeholder="Cari anime, komik, donghua..."
          className="pl-9 w-full h-9 rounded-full bg-muted"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          // Jeda agar klik pada hasil sempat terproses.
          onBlur={() => setTimeout(() => setFocused(false), 250)}
        />
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
      </form>

      {focused && enabled && sections.length > 0 && (
        <div className="absolute top-full mt-2 w-full min-w-[260px] bg-popover rounded-2xl border border-border/70 shadow-lg overflow-hidden z-50">
          <div className="max-h-[320px] overflow-y-auto py-1">
            {sections.map((section) => (
              <div key={section.label}>
                <div className="px-4 py-2 text-sm font-semibold text-muted-foreground bg-muted">{section.label}</div>
                {section.items.slice(0, 8).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="w-full px-4 py-2 text-left hover:bg-accent flex items-center gap-2"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(item.path)}
                  >
                    <img src={item.image} alt="" className="w-8 h-12 object-cover rounded" loading="lazy" />
                    <span className="flex-1 truncate">{item.title}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchBox;
