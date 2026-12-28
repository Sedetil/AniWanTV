import { Link } from "react-router-dom";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { findGenre, genrePath, useGenres, type GenreKind } from "@/hooks/useGenres";

interface Props {
  kind: GenreKind;
  names: string[];
  variant?: BadgeProps["variant"];
  className?: string;
}

/** Label genre di halaman detail. Yang punya halaman genre bisa diklik; sisanya label biasa. */
const GenreBadges = ({ kind, names, variant, className }: Props) => {
  const { data: genres } = useGenres(kind);
  return (
    <>
      {names.map((name) => {
        const genre = findGenre(genres, name);
        const badge = (
          <Badge variant={variant} className={className}>
            {name}
          </Badge>
        );
        return genre ? (
          <Link
            key={name}
            to={genrePath(kind, genre.slug)}
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {badge}
          </Link>
        ) : (
          <span key={name}>{badge}</span>
        );
      })}
    </>
  );
};

export default GenreBadges;
