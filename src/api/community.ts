// ─── Komunitas: daftar tontonan publik, ulasan, komentar (backend /api/v2) ────

import { apiRequest, unwrapData } from "./client";

export type ContentType = "anime" | "komik";

// ─── Daftar tontonan di profil ──────────────────────────────────────────────

export type PublicListKey = "watching" | "reading" | "completed";

export interface PublicListItem {
  id: string;
  title: string;
  type: ContentType;
  lastProgress: number;
  imageUrl?: string;
}

export interface PublicLists {
  hidden: boolean;
  counts: Record<PublicListKey, number>;
  lists: Record<PublicListKey, PublicListItem[]>;
}

export const fetchPublicLists = async (uid: string) =>
  unwrapData<PublicLists>(await apiRequest(`/api/v2/bookmarks/public/${encodeURIComponent(uid)}`));

export const setListsHidden = (hidden: boolean) =>
  apiRequest("/api/v2/bookmarks/visibility", { method: "POST", auth: "required", body: { hidden } });

// ─── Ulasan ──────────────────────────────────────────────────────────────────

export interface ReviewSummary {
  type: ContentType;
  id: string;
  title: string;
  imageUrl: string | null;
  count: number;
  average: number;
}

export interface Review {
  uid: string;
  username: string;
  photoUrl: string | null;
  rating: number;
  text: string;
  updatedAt: string | null;
}

export interface ReviewsResponse {
  summary: ReviewSummary;
  items: Review[];
  mine: Review | null;
}

/** ID konten dipakai sebagai segmen URL backend: huruf kecil, tanpa "/". */
export const reviewContentId = (raw: string) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean)
    .pop() ?? "";

export const fetchReviews = async (type: ContentType, id: string) =>
  unwrapData<ReviewsResponse>(
    await apiRequest(`/api/v2/reviews/${type}/${encodeURIComponent(id)}`, { auth: "optional" })
  );

export const saveReview = async (
  type: ContentType,
  id: string,
  body: { rating: number; text: string; title: string; imageUrl?: string | null }
) =>
  unwrapData<ReviewsResponse>(
    await apiRequest(`/api/v2/reviews/${type}/${encodeURIComponent(id)}`, { method: "PUT", auth: "required", body })
  );

export const deleteReview = (type: ContentType, id: string, uid?: string) =>
  apiRequest(
    `/api/v2/reviews/${type}/${encodeURIComponent(id)}${uid ? `?uid=${encodeURIComponent(uid)}` : ""}`,
    { method: "DELETE", auth: "required" }
  );

export const fetchTopRated = async (type: ContentType, limit = 20) =>
  unwrapData<ReviewSummary[]>(await apiRequest(`/api/v2/reviews/top?type=${type}&limit=${limit}`));

// ─── Komentar ────────────────────────────────────────────────────────────────

export interface Comment {
  id: string;
  uid: string;
  username: string;
  photoUrl: string | null;
  role: string;
  text: string;
  replyTo: { id: string; username: string } | null;
  createdAt: string | null;
}

export interface CommentsPage {
  total: number;
  items: Comment[];
  nextCursor: string | null;
}

const slugPart = (raw: string) =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

/** Kunci thread komentar episode: "ep:<anime>:<episode>". */
export const episodeThreadKey = (animeId: string, episodeId: string) => `ep:${slugPart(animeId)}:${slugPart(episodeId)}`;
/** Kunci thread komentar chapter: "ch:<slug chapter>" (dari URL chapter). */
export const chapterThreadKey = (chapterUrl: string) => `ch:${slugPart(reviewContentId(chapterUrl))}`;

export const fetchComments = async (key: string, before?: string | null) =>
  unwrapData<CommentsPage>(
    await apiRequest(
      `/api/v2/comments?key=${encodeURIComponent(key)}${before ? `&before=${encodeURIComponent(before)}` : ""}`
    )
  );

export const postComment = async (key: string, text: string, replyTo?: string | null) =>
  unwrapData<Comment>(
    await apiRequest("/api/v2/comments", { method: "POST", auth: "required", body: { key, text, replyTo: replyTo ?? null } })
  );

export const deleteComment = (key: string, id: string) =>
  apiRequest(`/api/v2/comments/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}`, {
    method: "DELETE",
    auth: "required",
  });

// ─── Like / dislike episode (data sama dengan aplikasi) ─────────────────────

export type EpisodeVote = "like" | "dislike";
export interface EpisodeRating {
  likes: number;
  dislikes: number;
  mine: EpisodeVote | null;
}

export const fetchEpisodeRating = async (episodeId: string) =>
  unwrapData<EpisodeRating>(
    await apiRequest(`/api/v2/episode-rating?id=${encodeURIComponent(episodeId)}`, { auth: "optional" })
  );

export const voteEpisode = async (episodeId: string, vote: EpisodeVote | null) =>
  unwrapData<EpisodeRating>(
    await apiRequest("/api/v2/episode-rating", { method: "PUT", auth: "required", body: { id: episodeId, vote } })
  );
