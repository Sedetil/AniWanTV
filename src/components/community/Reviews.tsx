import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/services/chat";
import { publicProfilePath } from "@/services/publicProfile";
import { deleteReview, saveReview, type ContentType, type Review } from "@/api/community";
import { useBlocks } from "@/hooks/useBlocks";
import { reviewsKey, useReviews } from "@/hooks/useReviews";
import { UserAvatar } from "./UserAvatar";

const MAX_TEXT = 200;
const LABELS = ["", "Buruk", "Kurang", "Lumayan", "Bagus", "Luar biasa"];

export const Stars = ({ value, size = "h-4 w-4", className }: { value: number; size?: string; className?: string }) => (
  <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value} dari 5 bintang`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={cn(size, n <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")}
        aria-hidden
      />
    ))}
  </span>
);

/** Ringkas: "★ 4.3 · 12 ulasan" (dipakai di bawah judul). */
export const RatingBadge = ({ type, id, onClick }: { type: ContentType; id: string; onClick?: () => void }) => {
  const { data } = useReviews(type, id);
  if (!data?.summary.count) return null;
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-2.5 py-1 text-sm font-semibold text-amber-500 hover:bg-amber-400/20">
      <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />
      {data.summary.average.toFixed(1)}
      <span className="font-normal text-muted-foreground">· {data.summary.count} ulasan</span>
    </button>
  );
};

/** Rating 1–5 + ulasan singkat. Satu ulasan per akun per judul (bisa diubah/dihapus). */
export const ReviewsPanel = ({
  type,
  id,
  title,
  imageUrl,
}: {
  type: ContentType;
  id: string;
  title: string;
  imageUrl?: string | null;
}) => {
  const { user } = useAuth();
  const location = useLocation();
  const qc = useQueryClient();
  const reviews = useReviews(type, id);
  const { isBlocked } = useBlocks();
  const mine = reviews.data?.mine ?? null;
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);

  // Isi form dengan ulasan sendiri yang sudah ada.
  useEffect(() => {
    setRating(mine?.rating ?? 0);
    setText(mine?.text ?? "");
  }, [mine?.rating, mine?.text]);

  const save = useMutation({
    mutationFn: () => saveReview(type, id, { rating, text: text.trim(), title, imageUrl }),
    onSuccess: (data) => {
      qc.setQueryData(reviewsKey(type, id), data);
      void qc.invalidateQueries({ queryKey: ["topRated"] });
      setEditing(false);
      toast.success(mine ? "Ulasan diperbarui" : "Terima kasih atas ulasannya!");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menyimpan ulasan"),
  });
  const remove = useMutation({
    mutationFn: () => deleteReview(type, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: reviewsKey(type, id) });
      void qc.invalidateQueries({ queryKey: ["topRated"] });
      setRating(0);
      setText("");
      toast.success("Ulasan dihapus");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menghapus ulasan"),
  });

  const summary = reviews.data?.summary;
  const others = (reviews.data?.items ?? []).filter((r) => r.uid !== user?.uid && !isBlocked(r.uid));
  const showForm = user && (!mine || editing);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
        {reviews.isLoading ? (
          <Skeleton className="h-12 w-48" />
        ) : (
          <>
            <div className="text-4xl font-bold tabular-nums">{summary?.count ? summary.average.toFixed(1) : "–"}</div>
            <div className="space-y-1">
              <Stars value={summary?.average ?? 0} />
              <p className="text-xs text-muted-foreground">
                {summary?.count ? `${summary.count} ulasan dari penonton AniWan` : "Belum ada ulasan. Jadilah yang pertama!"}
              </p>
            </div>
          </>
        )}
      </div>

      {!user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">Masuk untuk memberi rating dan ulasan.</p>
          <Button asChild size="sm" className="rounded-full">
            <Link to="/login" state={{ from: location.pathname + location.search }}>
              Masuk
            </Link>
          </Button>
        </div>
      ) : showForm ? (
        <form
          className="space-y-3 rounded-xl border border-border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rating) return toast.error("Pilih bintang dulu");
            save.mutate();
          }}
        >
          <p className="text-sm font-medium">{mine ? "Ubah ulasanmu" : "Beri rating"}</p>
          <div className="flex items-center gap-3">
            <div className="flex" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} bintang`}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => setRating(n)}
                  className="p-0.5"
                >
                  <Star
                    className={cn(
                      "h-7 w-7 transition-colors",
                      n <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"
                    )}
                  />
                </button>
              ))}
            </div>
            <span className="text-sm text-muted-foreground">{LABELS[hover || rating]}</span>
          </div>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
            placeholder="Satu kalimat tentang judul ini (opsional)"
            rows={2}
            className="resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground tabular-nums">
              {text.length}/{MAX_TEXT}
            </span>
            <div className="flex gap-2">
              {mine && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
                  Batal
                </Button>
              )}
              <Button type="submit" size="sm" className="rounded-full" disabled={save.isPending || !rating}>
                {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {mine ? "Simpan" : "Kirim ulasan"}
              </Button>
            </div>
          </div>
        </form>
      ) : mine ? (
        <ReviewItem review={mine} own onEdit={() => setEditing(true)} onDelete={() => remove.mutate()} deleting={remove.isPending} />
      ) : null}

      {others.length > 0 && (
        <ul className="space-y-3">
          {others.map((r) => (
            <li key={r.uid}>
              <ReviewItem review={r} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const ReviewItem = ({
  review,
  own,
  onEdit,
  onDelete,
  deleting,
}: {
  review: Review;
  own?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}) => (
  <div className={cn("flex gap-3 rounded-xl border p-3", own ? "border-primary/30 bg-primary/5" : "border-border bg-card")}>
    <Link to={publicProfilePath(review.uid)} className="shrink-0" aria-label={`Profil ${review.username}`}>
      <UserAvatar uid={review.uid} name={review.username} photo={review.photoUrl} className="h-9 w-9" />
    </Link>
    <div className="min-w-0 flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <Link to={publicProfilePath(review.uid)} className="text-sm font-semibold hover:text-primary">
          {own ? "Ulasanmu" : review.username}
        </Link>
        <Stars value={review.rating} size="h-3.5 w-3.5" />
        {review.updatedAt && <span className="text-xs text-muted-foreground">{timeAgo(new Date(review.updatedAt))}</span>}
      </div>
      {review.text && <p className="whitespace-pre-line break-words text-sm text-foreground/90">{review.text}</p>}
      {own && (
        <div className="flex gap-2 pt-1">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onEdit}>
            Ubah
          </Button>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-destructive hover:text-destructive" onClick={onDelete} disabled={deleting}>
            <Trash2 className="h-3.5 w-3.5" /> Hapus
          </Button>
        </div>
      )}
    </div>
  </div>
);
