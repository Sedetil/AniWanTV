import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { CornerDownRight, Ellipsis, Loader2, MessageSquare, Reply, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useBlocks } from "@/hooks/useBlocks";
import { usePublicCosmetics } from "@/hooks/useCosmetics";
import { LevelBadge, StyledName, TitleBadge } from "@/components/cosmetics/Cosmetics";
import { cn } from "@/lib/utils";
import { roleClass, shownRole } from "@/lib/roles";
import { timeAgo } from "@/services/chat";
import { publicProfilePath } from "@/services/publicProfile";
import { deleteComment, fetchComments, postComment, type Comment, type CommentsPage } from "@/api/community";
import { UserActionsDialog, type ActionSubject } from "./UserActionsDialog";
import { UserAvatar } from "./UserAvatar";

const MAX_TEXT = 500;

/**
 * Komentar per episode / chapter. `threadKey` dari episodeThreadKey() / chapterThreadKey().
 * Nama, bingkai, titel & level memakai kosmetik publik; badge role sama dengan chat.
 */
const CommentSection = ({ threadKey, className }: { threadKey: string; className?: string }) => {
  const { user } = useAuth();
  const location = useLocation();
  const qc = useQueryClient();
  const queryKey = useMemo(() => ["comments", threadKey], [threadKey]);
  const comments = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchComments(threadKey, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 30_000,
  });

  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);

  const [acting, setActing] = useState<ActionSubject | null>(null);
  const { isBlocked } = useBlocks();

  const items = useMemo(
    () => (comments.data?.pages.flatMap((p) => p.items) ?? []).filter((c) => !isBlocked(c.uid)),
    [comments.data, isBlocked]
  );
  const total = comments.data?.pages[0]?.total ?? 0;
  // Uid sendiri ikut diminta: role publiknya menentukan tombol hapus moderator.
  const uids = useMemo(() => [...new Set([...items.map((c) => c.uid), ...(user ? [user.uid] : [])])], [items, user]);
  const cosmetics = usePublicCosmetics(uids);
  const myRole = user ? cosmetics[user.uid]?.role : null;
  const canModerate = myRole === "admin" || myRole === "moderator";

  const update = (fn: (pages: CommentsPage[]) => CommentsPage[]) =>
    qc.setQueryData<InfiniteData<CommentsPage, string | null>>(queryKey, (old) =>
      old ? { ...old, pages: fn(old.pages) } : old
    );

  const submit = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const created = await postComment(threadKey, body, replyTo?.id);
      update((pages) =>
        pages.map((p, i) => (i === 0 ? { ...p, total: p.total + 1, items: [created, ...p.items] } : p))
      );
      setText("");
      setReplyTo(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengirim komentar");
    } finally {
      setSending(false);
    }
  };

  const remove = async (c: Comment) => {
    try {
      await deleteComment(threadKey, c.id);
      update((pages) =>
        pages.map((p, i) => ({
          ...p,
          total: i === 0 ? Math.max(0, p.total - 1) : p.total,
          items: p.items.filter((x) => x.id !== c.id),
        }))
      );
      toast.success("Komentar dihapus");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus komentar");
    }
  };

  return (
    <section className={cn("space-y-4", className)} aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="flex items-center gap-2 text-lg font-semibold">
        <MessageSquare className="h-5 w-5 text-primary" />
        Komentar
        {total > 0 && <span className="text-sm font-normal text-muted-foreground tabular-nums">({total})</span>}
      </h2>

      {user ? (
        <form
          className="space-y-2 rounded-xl border border-border bg-card p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {replyTo && (
            <div className="flex items-center justify-between gap-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs">
              <span className="truncate">
                Membalas <b>{replyTo.username}</b>: {replyTo.text}
              </span>
              <button type="button" onClick={() => setReplyTo(null)} aria-label="Batal membalas" className="shrink-0">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="Tulis komentar… (hindari spoiler ya)"
            rows={2}
            className="resize-none"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground tabular-nums">
              {text.length}/{MAX_TEXT}
            </span>
            <Button type="submit" size="sm" className="gap-1.5 rounded-full" disabled={sending || !text.trim()}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Kirim
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-3">
          <p className="text-sm text-muted-foreground">Masuk untuk ikut berkomentar.</p>
          <Button asChild size="sm" className="rounded-full">
            <Link to="/login" state={{ from: location.pathname + location.search }}>
              Masuk
            </Link>
          </Button>
        </div>
      )}

      {comments.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : comments.isError ? (
        <p className="text-sm text-muted-foreground">Komentar belum bisa dimuat.</p>
      ) : items.length === 0 && !comments.hasNextPage ? (
        <p className="text-sm text-muted-foreground">Belum ada komentar. Jadilah yang pertama!</p>
      ) : (
        <ul className="space-y-3">
          {items.map((c) => {
            const cos = cosmetics[c.uid];
            const role = shownRole(cos && "role" in cos ? cos.role : c.role);
            const own = c.uid === user?.uid;
            return (
              <li key={c.id} className="flex gap-3">
                <Link to={publicProfilePath(c.uid)} className="shrink-0" aria-label={`Profil ${c.username}`}>
                  <UserAvatar uid={c.uid} name={c.username} photo={c.photoUrl} className="h-9 w-9" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <Link to={publicProfilePath(c.uid)} className="text-sm font-semibold hover:opacity-80">
                      <StyledName item={cos?.equipped.name_color}>{c.username}</StyledName>
                    </Link>
                    {role && (
                      <span className={cn("rounded px-1.5 py-px text-[9px] font-bold uppercase", roleClass(role))}>{role}</span>
                    )}
                    <LevelBadge level={cos?.level} />
                    <TitleBadge item={cos?.equipped.title} />
                    {c.createdAt && <span className="text-xs text-muted-foreground">{timeAgo(new Date(c.createdAt))}</span>}
                  </div>
                  {c.replyTo && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <CornerDownRight className="h-3 w-3" /> membalas {c.replyTo.username}
                    </p>
                  )}
                  <p className="mt-0.5 whitespace-pre-line break-words text-sm text-foreground/90">{c.text}</p>
                  <div className="mt-1 flex gap-3 text-xs text-muted-foreground">
                    {user && !own && (
                      <button className="flex items-center gap-1 hover:text-foreground" onClick={() => setReplyTo(c)}>
                        <Reply className="h-3.5 w-3.5" /> Balas
                      </button>
                    )}
                    {user && (own || canModerate) && (
                      <button className="flex items-center gap-1 hover:text-destructive" onClick={() => void remove(c)}>
                        <Trash2 className="h-3.5 w-3.5" /> Hapus
                      </button>
                    )}
                    {user && !own && (
                      <button
                        className="px-1 hover:text-foreground"
                        title="Laporkan atau blokir"
                        aria-label={`Laporkan atau blokir ${c.username}`}
                        onClick={() =>
                          setActing({ uid: c.uid, name: c.username, target: { kind: "comment", place: threadKey, itemId: c.id } })
                        }
                      >
                        <Ellipsis className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {comments.hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => void comments.fetchNextPage()}
          disabled={comments.isFetchingNextPage}
        >
          {comments.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
          Muat komentar lainnya
        </Button>
      )}
      <UserActionsDialog subject={acting} onClose={() => setActing(null)} />
    </section>
  );
};

export default CommentSection;
