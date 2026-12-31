import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { publicProfilePath } from "@/services/publicProfile";
import { roleClass, shownRole } from "@/lib/roles";
import type { PublicCosmetics } from "@/api/cosmetics";
import { useBlocks } from "@/hooks/useBlocks";
import { usePublicCosmetics } from "@/hooks/useCosmetics";
import { UserActionsDialog, type ActionSubject } from "@/components/community/UserActionsDialog";
import { AvatarFrame, LevelBadge, StyledName, TitleBadge } from "@/components/cosmetics/Cosmetics";
import { bubbleStyle } from "@/components/cosmetics/style";
import { ArrowDown, ArrowLeft, AtSign, BadgeCheck, Copy, CornerUpLeft, Ellipsis, Loader2, LogIn, MessageCircle, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import WhatsAppGroupCard from "@/components/community/WhatsAppGroupCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { isFirebaseConfigured } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import {
  MAX_MESSAGE_LENGTH,
  REACTION_EMOJIS,
  clearMentionBadge,
  deleteMessage,
  fetchChatUserProfile,
  sendMessage,
  subscribeMessages,
  subscribeRooms,
  timeAgo,
  toggleReaction,
  type ChatMention,
  type ChatMessage,
  type ChatRoom,
  type ChatUserProfile,
} from "@/services/chat";

/** Layar lebar (≥1024px): daftar room + isi chat berdampingan. */
const useIsWide = () => {
  const get = () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
};

const Chat = () => {
  const { user } = useAuth();
  const isWide = useIsWide();
  const [params, setParams] = useSearchParams();
  const [rooms, setRooms] = useState<ChatRoom[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setError("Chat belum tersedia di web ini.");
      return;
    }
    return subscribeRooms(setRooms, () => setError("Gagal memuat room chat."));
  }, []);

  const requested = params.get("room");
  // Layar lebar selalu menampilkan satu room; HP menampilkan daftar dulu.
  const activeId = requested || (isWide ? rooms?.[0]?.id : undefined);
  const activeRoom = rooms?.find((r) => r.id === activeId) || null;

  const openRoom = (id: string) => setParams({ room: id }, { replace: Boolean(requested) && isWide });
  const closeRoom = () => setParams({}, { replace: true });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto px-3 pb-24 pt-[4.75rem] md:px-6 md:pt-24 lg:pb-6">
        <div
          className={cn(
            "lg:grid lg:h-[calc(100dvh-7.5rem)] lg:grid-cols-[320px_1fr] lg:overflow-hidden lg:rounded-3xl lg:border lg:border-border lg:bg-card/40",
            !isWide && activeRoom && "hidden"
          )}
        >
          <RoomList rooms={rooms} error={error} activeId={activeId} uid={user?.uid} onOpen={openRoom} />
          {isWide && (
            <div className="min-h-0 border-l border-border">
              {activeRoom ? (
                <RoomView key={activeRoom.id} room={activeRoom} />
              ) : (
                <EmptyPane loading={!rooms && !error} />
              )}
            </div>
          )}
        </div>
      </main>

      {/* HP: room dibuka layar penuh, di atas bottom navigation. */}
      {!isWide &&
        activeRoom &&
        createPortal(
          <div className="fixed inset-0 z-[10001] flex h-[100dvh] flex-col bg-background">
            <RoomView key={activeRoom.id} room={activeRoom} onBack={closeRoom} />
          </div>,
          document.body
        )}
    </div>
  );
};

/* ───────────────────────────── Daftar room ───────────────────────────── */

const RoomList = ({
  rooms,
  error,
  activeId,
  uid,
  onOpen,
}: {
  rooms: ChatRoom[] | null;
  error: string | null;
  activeId?: string;
  uid?: string;
  onOpen: (id: string) => void;
}) => {
  const { isNameBlocked } = useBlocks();
  return (
  <aside className="flex min-h-0 flex-col">
    <div className="px-1 pb-4 pt-2 lg:border-b lg:border-border lg:px-5 lg:py-5">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MessageCircle className="h-6 w-6 text-primary" /> Obrolan Komunitas
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">Ngobrol bareng sesama penonton AniWanTV.</p>
    </div>
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto lg:p-3">
      <WhatsAppGroupCard />
      {error && <p className="rounded-2xl bg-muted/40 p-4 text-sm text-muted-foreground">{error}</p>}
      {!rooms && !error &&
        Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-muted/40" />)}
      {rooms?.length === 0 && <p className="p-4 text-sm text-muted-foreground">Belum ada room.</p>}
      {rooms?.map((room) => {
        const mentioned = Boolean(uid && room.unreadMentions.includes(uid));
        const active = room.id === activeId;
        return (
          <button
            key={room.id}
            type="button"
            onClick={() => onOpen(room.id)}
            className={cn(
              "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors",
              active ? "border-primary/40 bg-primary/10" : "border-border/60 bg-card/60 hover:bg-muted/50"
            )}
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-muted text-2xl">{room.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">{room.name}</span>
                <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{timeAgo(room.lastMessageAt)}</span>
              </span>
              <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                {isNameBlocked(room.lastMessageBy) ? (
                  "Pesan disembunyikan"
                ) : room.lastMessage ? (
                  <>
                    <span className="text-foreground/80">{room.lastMessageBy}:</span> {room.lastMessage}
                  </>
                ) : (
                  room.description
                )}
              </span>
            </span>
            {mentioned && (
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground" title="Kamu di-mention">
                <AtSign className="h-3.5 w-3.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  </aside>
  );
};

const EmptyPane = ({ loading }: { loading: boolean }) => (
  <div className="grid h-full place-items-center p-6 text-center text-muted-foreground">
    {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <p>Pilih room untuk mulai ngobrol.</p>}
  </div>
);

/* ───────────────────────────── Isi room ───────────────────────────── */

const dayLabel = (d: Date) => {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hari ini";
  if (d.toDateString() === yesterday.toDateString()) return "Kemarin";
  return d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

const RoomView = ({ room, onBack }: { room: ChatRoom; onBack?: () => void }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [allMessages, setMessages] = useState<ChatMessage[] | null>(null);
  const { isBlocked, isNameBlocked } = useBlocks();
  const messages = useMemo(() => allMessages?.filter((m) => !isBlocked(m.userId)) ?? null, [allMessages, isBlocked]);
  const [acting, setActing] = useState<ActionSubject | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ username: string; content: string } | null>(null);
  const [showJump, setShowJump] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const forceScrollRef = useRef(true);
  const lastIdRef = useRef<string>();
  const profiles = useLiveProfiles(messages, Boolean(user));

  useEffect(() => {
    setMessages(null);
    return subscribeMessages(room.id, setMessages, () => toast.error("Gagal memuat pesan."));
  }, [room.id]);

  // Buka room = mention untukmu dianggap sudah dibaca.
  useEffect(() => {
    if (user && room.unreadMentions.includes(user.uid)) void clearMentionBadge(room.id, user.uid);
  }, [room.id, room.unreadMentions, user]);

  // Tetap di bawah bila sedang di bawah (atau baru kirim pesan).
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !messages) return;
    const lastId = messages[messages.length - 1]?.id;
    const isNew = lastId !== lastIdRef.current;
    lastIdRef.current = lastId;
    if (forceScrollRef.current || nearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      forceScrollRef.current = false;
      setShowJump(false);
    } else if (isNew) {
      setShowJump(true);
    }
  }, [messages]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottomRef.current) setShowJump(false);
  };

  const jumpToBottom = () => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const senderIds = useMemo(() => (messages ?? []).map((m) => m.userId), [messages]);
  const cosmetics = usePublicCosmetics(senderIds);

  const members = useMemo(() => {
    const seen = new Map<string, ChatMention>();
    [...(messages || [])].reverse().forEach((m) => {
      if (m.userId && m.userId !== user?.uid && !seen.has(m.userId)) {
        seen.set(m.userId, { userId: m.userId, username: profiles[m.userId]?.username || m.username });
      }
    });
    return [...seen.values()];
  }, [messages, profiles, user?.uid]);

  const goLogin = () => navigate("/login", { state: { from: location.pathname + location.search } });

  const react = async (msg: ChatMessage, emoji: string) => {
    if (!user) return goLogin();
    setSelectedId(null);
    try {
      await toggleReaction(room.id, msg.id, emoji, user.uid);
    } catch {
      toast.error("Gagal memberi reaksi.");
    }
  };

  const remove = async (msg: ChatMessage) => {
    setSelectedId(null);
    if (!window.confirm("Hapus pesan ini?")) return;
    try {
      await deleteMessage(room.id, msg.id);
    } catch {
      toast.error("Gagal menghapus pesan.");
    }
  };

  return (
    <section className="flex h-full min-h-0 flex-col">
      {/* Kepala room */}
      <div className="flex items-center gap-3 border-b border-border bg-card/70 px-3 py-3 backdrop-blur-md sm:px-5">
        {onBack && (
          <Button variant="ghost" size="icon" onClick={onBack} aria-label="Kembali ke daftar room" className="rounded-xl bg-muted/60 text-primary">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-xl">{room.icon}</span>
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{room.name}</h2>
          <p className="truncate text-xs text-muted-foreground">{room.description}</p>
        </div>
      </div>

      {/* Pesan */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          onScroll={onScroll}
          className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest("[data-bubble]")) setSelectedId(null);
          }}
        >
          {!messages && (
            <div className="grid h-full place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {messages?.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <p className="text-4xl">👋</p>
                <p className="mt-2 font-medium">Belum ada pesan</p>
                <p className="text-sm text-muted-foreground">Jadi yang pertama menyapa di {room.name}!</p>
              </div>
            </div>
          )}
          {messages?.map((msg, i) => {
            const prev = messages[i - 1];
            const newDay = msg.timestamp && (!prev?.timestamp || prev.timestamp.toDateString() !== msg.timestamp.toDateString());
            const grouped =
              !newDay && prev && prev.userId === msg.userId && !msg.replyTo &&
              msg.timestamp && prev.timestamp && msg.timestamp.getTime() - prev.timestamp.getTime() < 3 * 60_000;
            return (
              <Fragment key={msg.id}>
                {newDay && (
                  <div className="my-4 flex justify-center">
                    <span className="rounded-full bg-muted/70 px-3 py-1 text-[11px] text-muted-foreground">{dayLabel(msg.timestamp!)}</span>
                  </div>
                )}
                <MessageBubble
                  msg={msg}
                  profile={profiles[msg.userId]}
                  cosmetics={msg.userId ? cosmetics[msg.userId] : undefined}
                  isMe={msg.userId === user?.uid}
                  uid={user?.uid}
                  grouped={Boolean(grouped)}
                  selected={selectedId === msg.id}
                  onSelect={() => setSelectedId((id) => (id === msg.id ? null : msg.id))}
                  onReply={() => {
                    setSelectedId(null);
                    setReplyTo({ username: profiles[msg.userId]?.username || msg.username, content: msg.content });
                  }}
                  onReact={(emoji) => react(msg, emoji)}
                  onDelete={() => remove(msg)}
                  replyHidden={isNameBlocked(msg.replyTo?.username ?? null)}
                  onMore={() => {
                    setSelectedId(null);
                    setActing({
                      uid: msg.userId,
                      name: profiles[msg.userId]?.username || msg.username,
                      target: { kind: "chat", place: room.id, itemId: msg.id },
                    });
                  }}
                />
              </Fragment>
            );
          })}
        </div>
        {showJump && (
          <button
            type="button"
            onClick={jumpToBottom}
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-lg"
          >
            <ArrowDown className="h-3.5 w-3.5" /> Pesan baru
          </button>
        )}
      </div>

      {/* Input */}
      {user ? (
        <Composer
          roomId={room.id}
          members={members}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onSent={() => {
            forceScrollRef.current = true;
            setReplyTo(null);
          }}
        />
      ) : (
        <div className="border-t border-border bg-card/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button onClick={goLogin} className="w-full rounded-full">
            <LogIn className="mr-2 h-4 w-4" /> Masuk untuk ikut ngobrol
          </Button>
        </div>
      )}
      <UserActionsDialog subject={acting} onClose={() => setActing(null)} />
    </section>
  );
};

/** Nama/badge pengirim yang terkini dari users/{uid} (perlu login, sesuai rules). */
function useLiveProfiles(messages: ChatMessage[] | null, enabled: boolean) {
  const [profiles, setProfiles] = useState<Record<string, ChatUserProfile>>({});
  useEffect(() => {
    if (!enabled || !messages) return;
    const ids = [...new Set(messages.map((m) => m.userId).filter(Boolean))].filter((id) => !(id in profiles));
    ids.forEach((id) =>
      fetchChatUserProfile(id).then((p) => {
        if (p) setProfiles((prev) => ({ ...prev, [id]: p }));
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, enabled]);
  return profiles;
}

const Avatar = ({ name, photo, className }: { name: string; photo: string | null; className?: string }) => {
  const [broken, setBroken] = useState(false);
  return photo && !broken ? (
    <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={cn("rounded-full object-cover", className)} />
  ) : (
    <span className={cn("grid place-items-center rounded-full bg-muted text-xs font-semibold uppercase text-muted-foreground", className)}>
      {name.slice(0, 1)}
    </span>
  );
};

/** Teks pesan dengan @mention disorot. */
const MessageText = ({ content, mentions, isMe }: { content: string; mentions: ChatMention[]; isMe: boolean }) => {
  if (!mentions.length) return <>{content}</>;
  const names = [...new Set(mentions.map((m) => `@${m.username}`))].sort((a, b) => b.length - a.length);
  const userIdByName = new Map(mentions.map((m) => [`@${m.username}`, m.userId]));
  const pattern = new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return (
    <>
      {content.split(pattern).map((part, i) =>
        names.includes(part) ? (
          userIdByName.get(part) ? (
            <Link
              key={i}
              to={publicProfilePath(userIdByName.get(part)!)}
              state={{ name: part.replace(/^@/, "") }}
              onClick={(e) => e.stopPropagation()}
              className={cn("rounded px-0.5 font-semibold hover:underline", isMe ? "bg-white/20 text-white" : "bg-primary/15 text-primary")}
            >
              {part}
            </Link>
          ) : (
            <span key={i} className={cn("rounded px-0.5 font-semibold", isMe ? "bg-white/20 text-white" : "bg-primary/15 text-primary")}>
              {part}
            </span>
          )
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  );
};

const MessageBubble = ({
  msg,
  profile,
  cosmetics,
  isMe,
  uid,
  grouped,
  selected,
  onSelect,
  onReply,
  onReact,
  onDelete,
  replyHidden,
  onMore,
}: {
  msg: ChatMessage;
  profile?: ChatUserProfile;
  cosmetics?: PublicCosmetics;
  isMe: boolean;
  uid?: string;
  grouped: boolean;
  selected: boolean;
  onSelect: () => void;
  onReply: () => void;
  onReact: (emoji: string) => void;
  onDelete: () => void;
  /** Kutipan dari akun yang diblokir. */
  replyHidden: boolean;
  onMore: () => void;
}) => {
  const name = profile?.username || msg.username;
  const photo = profile?.photoUrl ?? msg.photoUrl;
  const premium = profile?.isPremium ?? msg.isPremium;
  // Profil Firestore hanya terbaca setelah login; tamu memakai role dari API kosmetik publik.
  const role = shownRole(
    profile?.role ?? (cosmetics && "role" in cosmetics ? cosmetics.role : msg.role)
  );
  const mentionsMe = Boolean(uid && msg.mentions.some((m) => m.userId === uid));
  const reactions = Object.entries(msg.reactions);
  const equipped = cosmetics?.equipped ?? {};
  const bubble = bubbleStyle(equipped.bubble);
  // Teks terang di atas bubble berwarna (milik sendiri atau bubble kosmetik).
  const light = isMe || Boolean(bubble);

  return (
    <div className={cn("flex items-end gap-2", isMe ? "justify-end" : "justify-start", grouped ? "mt-1" : "mt-3")}>
      {!isMe &&
        (grouped ? (
          <span className="w-8 shrink-0" />
        ) : msg.userId ? (
          <Link to={publicProfilePath(msg.userId)} state={{ name }} className="mb-5 shrink-0 rounded-full" aria-label={`Profil ${name}`}>
            <AvatarFrame item={equipped.frame}>
              <Avatar name={name} photo={photo} className="h-8 w-8" />
            </AvatarFrame>
          </Link>
        ) : (
          <Avatar name={name} photo={photo} className="mb-5 h-8 w-8 shrink-0" />
        ))}
      <div className={cn("flex max-w-[80%] flex-col sm:max-w-[70%]", isMe ? "items-end" : "items-start")}>
        <div
          data-bubble
          role="button"
          tabIndex={0}
          onClick={onSelect}
          onKeyDown={(e) => e.key === "Enter" && onSelect()}
          style={bubble?.style}
          className={cn(
            "cursor-pointer rounded-2xl px-3.5 py-2 text-sm shadow-sm transition-[box-shadow] [overflow-wrap:anywhere]",
            isMe ? "rounded-br-md" : "rounded-bl-md",
            bubble ? cn("border", bubble.className) : isMe ? "bg-primary text-primary-foreground" : "border border-border/60 bg-card",
            mentionsMe && !isMe && "ring-1 ring-primary/60",
            selected && "ring-2 ring-primary/70"
          )}
        >
          {!grouped && (
            <div className={cn("mb-0.5 flex items-center gap-1.5", isMe && "flex-row-reverse")}>
              {role && <span className={cn("rounded px-1.5 py-px text-[9px] font-bold uppercase", roleClass(role))}>{role}</span>}
              <LevelBadge level={cosmetics?.level} />
              {!isMe && msg.userId ? (
                <Link
                  to={publicProfilePath(msg.userId)}
                  state={{ name }}
                  onClick={(e) => e.stopPropagation()}
                  className={cn("text-xs font-bold hover:opacity-80", premium ? "text-yellow-400" : light ? "text-white" : "text-sky-300")}
                >
                  <StyledName item={equipped.name_color}>{name}</StyledName>
                </Link>
              ) : (
                <span className={cn("text-xs font-bold", isMe ? "text-primary-foreground/90" : premium ? "text-yellow-400" : "text-sky-300")}>
                  {isMe ? "Anda" : name}
                </span>
              )}
              {premium && !isMe && <BadgeCheck className="h-3.5 w-3.5 text-sky-400" aria-label="Premium" />}
              <TitleBadge item={equipped.title} />
            </div>
          )}
          {msg.replyTo && !replyHidden && (
            <div className={cn("mb-1.5 rounded-lg border-l-2 px-2 py-1 text-xs", light ? "border-white/70 bg-black/15" : "border-primary bg-muted/60")}>
              <p className="font-semibold">{msg.replyTo.username}</p>
              <p className="line-clamp-2 opacity-80">{msg.replyTo.content}</p>
            </div>
          )}
          <p className="whitespace-pre-wrap leading-relaxed">
            <MessageText content={msg.content} mentions={msg.mentions} isMe={light} />
          </p>
          <p className={cn("mt-1 text-[10px]", light ? "opacity-70" : "text-muted-foreground")}>{timeAgo(msg.timestamp)}</p>
        </div>

        {reactions.length > 0 && (
          <div className={cn("-mt-1.5 flex flex-wrap gap-1", isMe ? "justify-end pr-2" : "pl-2")}>
            {reactions.map(([emoji, users]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(emoji)}
                className={cn(
                  "flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs shadow-sm",
                  uid && users.includes(uid) ? "border-primary/60 bg-primary/15" : "border-border bg-card"
                )}
              >
                {emoji} <span className="text-[10px] text-muted-foreground">{users.length}</span>
              </button>
            ))}
          </div>
        )}

        {selected && (
          <div data-bubble className={cn("mt-1.5 flex flex-wrap items-center gap-1 rounded-full border border-border bg-card/95 p-1 shadow-lg", isMe ? "justify-end" : "justify-start")}>
            {REACTION_EMOJIS.map((emoji) => (
              <button key={emoji} type="button" onClick={() => onReact(emoji)} className="grid h-8 w-8 place-items-center rounded-full text-lg transition-transform hover:scale-125 hover:bg-muted">
                {emoji}
              </button>
            ))}
            <span className="mx-0.5 h-5 w-px bg-border" />
            <IconAction label="Balas" onClick={onReply} icon={CornerUpLeft} />
            <IconAction
              label="Salin"
              icon={Copy}
              onClick={() => {
                void navigator.clipboard?.writeText(msg.content);
                toast.success("Pesan disalin");
                onSelect();
              }}
            />
            {isMe && <IconAction label="Hapus" onClick={onDelete} icon={Trash2} danger />}
            {uid && !isMe && msg.userId && <IconAction label="Laporkan atau blokir" onClick={onMore} icon={Ellipsis} />}
          </div>
        )}
      </div>
    </div>
  );
};

const IconAction = ({ label, onClick, icon: Icon, danger }: { label: string; onClick: () => void; icon: React.ElementType; danger?: boolean }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={cn("grid h-8 w-8 place-items-center rounded-full hover:bg-muted", danger ? "text-red-500" : "text-foreground/80")}
  >
    <Icon className="h-4 w-4" />
  </button>
);

/* ───────────────────────────── Input pesan ───────────────────────────── */

const Composer = ({
  roomId,
  members,
  replyTo,
  onCancelReply,
  onSent,
}: {
  roomId: string;
  members: ChatMention[];
  replyTo: { username: string; content: string } | null;
  onCancelReply: () => void;
  onSent: () => void;
}) => {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [pending, setPending] = useState<ChatMention[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  // Tinggi textarea mengikuti isi (maks ±5 baris).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [text]);

  const suggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members.filter((m) => m.username.toLowerCase().includes(q)).slice(0, 6);
  }, [members, mentionQuery]);

  const onChange = (value: string) => {
    setText(value.slice(0, MAX_MESSAGE_LENGTH));
    const caret = inputRef.current?.selectionStart ?? value.length;
    const match = value.slice(0, caret).match(/(?:^|\s)@([^\s@]*)$/);
    setMentionQuery(match ? match[1] : null);
  };

  const pickMention = (m: ChatMention) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([^\s@]*)$/, `@${m.username} `);
    const next = before + text.slice(caret);
    setText(next);
    setMentionQuery(null);
    setPending((prev) => (prev.some((p) => p.userId === m.userId) ? prev : [...prev, m]));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const send = async () => {
    const content = text.trim();
    if (!content || !user || sending) return;
    const mentions = pending.filter((m) => content.includes(`@${m.username}`));
    setSending(true);
    try {
      await sendMessage({ roomId, content, user, replyTo, mentions });
      setText("");
      setPending([]);
      setMentionQuery(null);
      onSent();
    } catch {
      toast.error("Gagal mengirim pesan.");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="relative border-t border-border bg-card/70 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md sm:px-5">
      {suggestions.length > 0 && (
        <div className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-2xl border border-border bg-popover shadow-xl sm:left-5 sm:right-auto sm:w-72">
          <p className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Mention</p>
          {suggestions.map((m) => (
            <button
              key={m.userId}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pickMention(m)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
            >
              <AtSign className="h-4 w-4 text-primary" /> {m.username}
            </button>
          ))}
        </div>
      )}

      {replyTo && (
        <div className="mb-2 flex items-start gap-2 rounded-xl border-l-2 border-primary bg-muted/60 px-3 py-2 text-xs">
          <CornerUpLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Membalas {replyTo.username}</p>
            <p className="truncate text-muted-foreground">{replyTo.content}</p>
          </div>
          <button type="button" onClick={onCancelReply} aria-label="Batal membalas" className="text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          placeholder="Tulis pesan… (@ untuk mention)"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMentionQuery(null);
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (suggestions.length) pickMention(suggestions[0]);
              else void send();
            }
          }}
          className="max-h-[132px] min-h-[44px] flex-1 resize-none rounded-3xl border border-border bg-muted/50 px-4 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <Button
          onClick={() => void send()}
          disabled={!text.trim() || sending}
          size="icon"
          aria-label="Kirim pesan"
          className="h-11 w-11 shrink-0 rounded-full"
        >
          {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
        </Button>
      </div>
      {text.length > MAX_MESSAGE_LENGTH - 100 && (
        <p className="mt-1 text-right text-[10px] text-muted-foreground">
          {text.length}/{MAX_MESSAGE_LENGTH}
        </p>
      )}
    </div>
  );
};

export default Chat;
