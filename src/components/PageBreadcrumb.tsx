import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { isDonghuaId } from "@/api/animeApi";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";

interface Crumb {
  label: string;
  /** Tanpa `to` = halaman yang sedang dibuka. */
  to?: string;
  /** Judul panjang: dipotong dengan "…" supaya breadcrumb tetap satu baris. */
  long?: boolean;
}

const COMICS: Crumb = { label: "Komik", to: "/comics" };
const animeSection = (animeId: string): Crumb =>
  isDonghuaId(animeId) ? { label: "Donghua", to: "/donghua" } : { label: "Anime", to: "/latest" };

type Props = { title: string; className?: string } & (
  | { comic: true; animeId?: never; episode?: never }
  | { animeId: string; episode?: number; comic?: never }
);

/** Beranda › Anime/Donghua/Komik › Judul (› Episode). Di HP, halaman nonton cukup Judul › Episode. */
const PageBreadcrumb = ({ title, className, comic, animeId, episode }: Props) => {
  const watching = episode !== undefined;
  // Judul tab browser mengikuti jejak halaman.
  usePageTitle(watching ? `${title} Episode ${episode}` : title);
  const crumbs: Crumb[] = [
    { label: "Beranda", to: "/" },
    comic ? COMICS : animeSection(animeId),
    { label: title, to: watching ? `/anime/${animeId}` : undefined, long: true },
    ...(watching ? [{ label: `Episode ${episode}` }] : []),
  ];

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex items-center text-sm text-muted-foreground">
        {crumbs.map(({ label, to, long }, i) => (
          <li
            key={i}
            className={cn("flex items-center", long ? "min-w-0" : "shrink-0", watching && i < 2 && "max-sm:hidden")}
          >
            {i > 0 && (
              <ChevronRight className={cn("mx-1 h-4 w-4 shrink-0", watching && i === 2 && "max-sm:hidden")} aria-hidden />
            )}
            {to ? (
              <Link to={to} className={cn("transition-colors hover:text-primary", long && "truncate")}>
                {label}
              </Link>
            ) : (
              <span aria-current="page" className={cn("font-medium text-foreground", long && "truncate")}>
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default PageBreadcrumb;
