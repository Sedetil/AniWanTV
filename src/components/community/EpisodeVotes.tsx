import { useNavigate, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { fetchEpisodeRating, voteEpisode, type EpisodeRating, type EpisodeVote } from "@/api/community";

const compact = (n: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Simulasi hasil vote di klien (dipakai untuk tampilan instan sebelum server menjawab). */
const applyVote = (r: EpisodeRating, vote: EpisodeVote | null): EpisodeRating => {
  let { likes, dislikes } = r;
  if (r.mine === "like") likes = Math.max(0, likes - 1);
  if (r.mine === "dislike") dislikes = Math.max(0, dislikes - 1);
  if (vote === "like") likes += 1;
  if (vote === "dislike") dislikes += 1;
  return { likes, dislikes, mine: vote };
};

/** Tombol 👍/👎 episode. Angkanya sama dengan di aplikasi Android. */
const EpisodeVotes = ({ episodeId }: { episodeId: string }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const queryKey = ["episodeRating", user?.uid ?? "guest", episodeId];
  const rating = useQuery({ queryKey, queryFn: () => fetchEpisodeRating(episodeId), enabled: Boolean(episodeId), staleTime: 30_000 });

  const vote = useMutation({
    mutationFn: (v: EpisodeVote | null) => voteEpisode(episodeId, v),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey });
      const prev = qc.getQueryData<EpisodeRating>(queryKey);
      if (prev) qc.setQueryData(queryKey, applyVote(prev, v));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKey, ctx.prev);
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    },
    onSuccess: (data) => qc.setQueryData(queryKey, data),
  });

  const data = rating.data;
  const press = (v: EpisodeVote) => {
    if (!user) {
      toast("Masuk dulu untuk memberi like", {
        action: { label: "Masuk", onClick: () => navigate("/login", { state: { from: location.pathname + location.search } }) },
      });
      return;
    }
    if (vote.isPending || !data) return;
    vote.mutate(data.mine === v ? null : v);
  };

  const total = (data?.likes ?? 0) + (data?.dislikes ?? 0);
  const likePct = total ? Math.round(((data?.likes ?? 0) / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-1">
      <div className="inline-flex h-9 items-stretch overflow-hidden rounded-full border border-border bg-card text-sm">
        <button
          onClick={() => press("like")}
          aria-pressed={data?.mine === "like"}
          aria-label="Suka episode ini"
          className={cn(
            "flex items-center gap-1.5 px-3 transition-colors hover:bg-muted",
            data?.mine === "like" ? "text-primary" : "text-foreground"
          )}
        >
          <ThumbsUp className={cn("h-4 w-4", data?.mine === "like" && "fill-primary")} />
          <span className="tabular-nums">{data ? compact(data.likes) : "–"}</span>
        </button>
        <span className="my-2 w-px bg-border" aria-hidden />
        <button
          onClick={() => press("dislike")}
          aria-pressed={data?.mine === "dislike"}
          aria-label="Tidak suka episode ini"
          className={cn(
            "flex items-center gap-1.5 px-3 transition-colors hover:bg-muted",
            data?.mine === "dislike" ? "text-primary" : "text-foreground"
          )}
        >
          <ThumbsDown className={cn("h-4 w-4", data?.mine === "dislike" && "fill-primary")} />
          <span className="tabular-nums">{data ? compact(data.dislikes) : "–"}</span>
        </button>
      </div>
      {total >= 5 && (
        <div className="h-0.5 w-full overflow-hidden rounded-full bg-muted" title={`${likePct}% suka`} aria-hidden>
          <div className="h-full bg-primary" style={{ width: `${likePct}%` }} />
        </div>
      )}
    </div>
  );
};

export default EpisodeVotes;
