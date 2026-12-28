import type { LatestComic, SpotlightAnime } from "@/api/animeApi";
import Carousel3D from "@/components/ui/Carousel3D";
import type { HeroItem } from "@/hooks/useHeroDetails";
import { known } from "@/lib/comicInfo";
import { comicPath } from "@/lib/comicRoutes";

interface HeroSectionProps {
  spotlight?: SpotlightAnime[];
  comics?: LatestComic[];
  loading?: boolean;
}

const SLIDES_PER_KIND = 5;

/** otherInfo dari backend: ["TV", "Oct 3, 2026 to ?", "7.75", "13 eps"], urutannya tidak selalu lengkap. */
const animeItem = (anime: SpotlightAnime): HeroItem => {
  const info = anime.otherInfo ?? [];
  const year = info.map((value) => value.match(/\b(?:19|20)\d{2}\b/)?.[0]).find(Boolean);
  const episodes = anime.episodes?.sub || anime.episodes?.dub;
  return {
    kind: "anime",
    id: anime.id,
    title: anime.name,
    url: `/anime/${anime.id}`,
    image: anime.poster,
    rating: info.find((value) => /^\d(?:\.\d+)?$|^10$/.test(value)),
    facts: [year, known(anime.type), episodes ? `${episodes} episode` : null].filter(Boolean) as string[],
    description: anime.description,
  };
};

const comicItem = (comic: LatestComic): HeroItem => ({
  kind: "comic",
  id: comic.url,
  title: comic.title,
  url: comicPath(comic.url),
  image: comic.image_url,
  rating: known(comic.rating),
  facts: [known(comic.type), /\d/.test(comic.latest_chapter ?? "") ? comic.latest_chapter : null].filter(
    Boolean
  ) as string[],
});

const HeroSection = ({ spotlight = [], comics = [], loading = false }: HeroSectionProps) => {
  if (loading) {
    return (
      <div className="flex h-[78vh] min-h-[480px] w-full items-end bg-gradient-to-b from-primary/10 to-background md:h-[86vh]">
        <div className="container mx-auto animate-pulse px-4 pb-20 md:px-6 md:pb-28">
          <div className="mb-4 h-10 w-2/3 max-w-lg rounded-md bg-muted-foreground/20 md:h-12" />
          <div className="mb-4 h-5 w-1/2 max-w-xs rounded-md bg-muted-foreground/20" />
          <div className="mb-6 h-10 w-full max-w-xl rounded-md bg-muted-foreground/20" />
          <div className="h-12 w-44 rounded-full bg-muted-foreground/20 md:h-14" />
        </div>
      </div>
    );
  }

  const items = [
    ...spotlight.slice(0, SLIDES_PER_KIND).map(animeItem),
    ...comics.slice(0, SLIDES_PER_KIND).map(comicItem),
  ];
  return <Carousel3D items={items} className="w-full" />;
};

export default HeroSection;
