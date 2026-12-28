
import React, { useState } from "react";
import { BookOpen, Star } from "lucide-react";
import CoverImage from "@/components/CoverImage";
import { Badge } from "@/components/ui/badge";
import { m as motion } from "framer-motion";
import AnimeCard from "./AnimeCard";
import AnimeCardSkeleton from "./AnimeCardSkeleton";
import PageNumbers from "./PageNumbers";
import { TopAnime, LatestAnime } from "@/api/animeApi";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { comicPath } from "@/lib/comicRoutes";

interface AnimeGridProps {
  title: React.ReactNode;
  animeList: (TopAnime | LatestAnime | any)[];
  loading?: boolean;
  pagination?: {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
  };
  aspectRatio?: "portrait" | "square" | "video";
  viewType?: "grid" | "list";
}

const AnimeGrid = ({
  title,
  animeList = [],
  loading = false,
  pagination,
  aspectRatio = "portrait",
  viewType = "grid",
}: AnimeGridProps) => {
  const skeletonCount = 12;
  
  // Stagger animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };
  
  const itemVariants = {
    hidden: {
      opacity: 0,
      y: 20,
      scale: 0.9
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 24
      }
    },
  };
  
  return (
    <div className="space-y-4">
      <div className="text-2xl font-bold text-foreground">{title}</div>
      
      <motion.div
        className={cn(
          "grid gap-4 overflow-x-hidden",
          viewType === "grid" ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" : "",
          viewType === "list" ? "grid-cols-1" : ""
        )}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {loading
          ? Array(skeletonCount)
              .fill(0)
              .map((_, i) => (
                <AnimeCardSkeleton key={i} aspectRatio={aspectRatio} viewType={viewType} />
              ))
          : animeList.map((item, index) => {
              // Check if this is a comic
              const isComic = item.type === "comic";
              
              // Create unique key by combining URL with index to avoid duplicates across tabs
              const uniqueKey = `${item.url}-${index}`;
              
              // Debug: Log item data untuk memverifikasi rating
              
              if (isComic) {
                return (
                  <motion.div
                    key={uniqueKey}
                    variants={itemVariants}
                    custom={index}
                  >
                    <ComicCard
                      comic={item}
                      aspectRatio={aspectRatio}
                      viewType={viewType}
                    />
                  </motion.div>
                );
              }
              
              return (
                <motion.div
                  key={uniqueKey}
                  variants={itemVariants}
                  custom={index}
                >
                  <AnimeCard
                    anime={item}
                    aspectRatio={aspectRatio}
                    viewType={viewType}
                  />
                </motion.div>
              );
            })}
      </motion.div>
      
      {pagination && (
        <PageNumbers
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={pagination.onPageChange}
          disabled={loading}
        />
      )}

      {!loading && animeList.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-muted-foreground">Belum ada isi untuk ditampilkan</p>
        </div>
      )}
    </div>
  );
};

// Comic Card Component
const ComicCard = ({ comic, aspectRatio = "portrait", viewType = "grid" }: {
  comic: any;
  aspectRatio?: "portrait" | "square" | "video";
  viewType?: "grid" | "list";
}) => {
  const [imageError, setImageError] = useState(false);
  
  // Debug: Log comic data untuk memverifikasi rating

  const aspectRatioClass = {
    portrait: "aspect-[2/3]",
    square: "aspect-square",
    video: "aspect-video",
  };

  const fallbackImage = "/placeholder.svg";

  return (
    <div
      className={cn(
        "group anime-card relative",
        viewType === "list" ? "flex flex-row h-24 md:h-32" : "flex-col",
      )}
    >
      {/* Card Image */}
      <div
        className={cn(
          "relative overflow-hidden",
          viewType === "list"
            ? "w-16 md:w-24 h-full"
            : aspectRatioClass[aspectRatio],
          "bg-muted"
        )}
      >
        <CoverImage
          src={
            imageError
              ? fallbackImage
              : comic.image_url?.startsWith("http")
              ? comic.image_url
              : `https:${comic.image_url}`
          }
          alt={comic.title}
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
        />

        {/* Book Icon Overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100">
          <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <BookOpen className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* Card Content */}
      <div
        className={cn("flex flex-col p-2", viewType === "list" ? "flex-1" : "")}
      >
        <h3 className="font-medium text-sm line-clamp-2 text-foreground/90 group-hover:text-primary transition-colors">
          {comic.title}
        </h3>
        
        {/* Rating untuk comic */}
        {comic.rating && comic.rating !== "N/A" && (
          <div className="flex items-center mt-1 text-xs text-muted-foreground">
            <Star
              className="h-3 w-3 text-yellow-500 mr-1"
              fill="currentColor"
            />
            <span>{comic.rating}</span>
          </div>
        )}
      </div>

      {/* Full card is clickable */}
      <Link
        to={comicPath(comic.url)}
        className="absolute inset-0"
        aria-label={comic.title}
      />
    </div>
  );
};


export default AnimeGrid;