import { useQuery } from "@tanstack/react-query";
import { fetchReviews, type ContentType } from "@/api/community";

export const reviewsKey = (type: ContentType, id: string) => ["reviews", type, id] as const;

/** Ringkasan + ulasan satu judul (dipakai badge rating dan panel ulasan, satu cache). */
export const useReviews = (type: ContentType, id: string) =>
  useQuery({ queryKey: reviewsKey(type, id), queryFn: () => fetchReviews(type, id), enabled: Boolean(id), staleTime: 60_000 });
