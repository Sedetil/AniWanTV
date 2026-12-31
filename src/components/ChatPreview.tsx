import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, EyeOff, MessageCircle } from "lucide-react";
import { isFirebaseConfigured } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import { useBlocks } from "@/hooks/useBlocks";
import useScrollAnimation from "@/hooks/useScrollAnimation";
import { SPOILER_ROOM_ID, timeAgo, type ChatRoom } from "@/services/chatShared";

/**
 * Beranda: "Obrolan Komunitas" — room dengan aktivitas terbaru (seperti
 * _buildChatPreviewSection di aplikasi). Diambil sekali, bukan realtime.
 * Isi Spoiler Zone disamarkan supaya pengunjung tidak kena spoiler.
 * Baru diminta saat bagian ini hampir terlihat, supaya tidak memberatkan pembukaan beranda.
 */
const ChatPreview = () => {
  const [ref, near] = useScrollAnimation({ rootMargin: "400px", threshold: 0 });
  const { data: rooms, isPending } = useQuery({
    queryKey: ["chatPreview"],
    queryFn: () => import("@/services/chatPreview").then((m) => m.fetchLatestRooms(4)),
    enabled: isFirebaseConfigured && near,
    staleTime: 60_000,
  });

  if (!isFirebaseConfigured) return null;

  return (
    <section ref={ref}>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="relative text-2xl font-bold md:text-3xl">
          Obrolan Komunitas
          <span className="absolute -bottom-2 left-0 h-1 w-16 rounded-full bg-primary" />
        </h2>
        <Link to="/chat" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Gabung obrolan <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
        {isPending &&
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[148px] w-[260px] shrink-0 animate-pulse rounded-2xl bg-muted/40 md:w-auto" />
          ))}
        {rooms?.map((room) => <RoomCard key={room.id} room={room} />)}
        {rooms?.length === 0 && (
          <Link
            to="/chat"
            className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-border p-5 text-muted-foreground hover:border-primary/50 md:col-span-full"
          >
            <span className="text-3xl">👋</span>
            <span>
              <span className="block font-medium text-foreground">Belum ada obrolan</span>
              Jadi yang pertama menyapa komunitas AniWanTV!
            </span>
          </Link>
        )}
      </div>
    </section>
  );
};

const RoomCard = ({ room }: { room: ChatRoom }) => {
  const spoiler = room.id === SPOILER_ROOM_ID;
  const { isNameBlocked } = useBlocks();
  return (
    <Link
      to={`/chat?room=${encodeURIComponent(room.id)}`}
      className="group flex w-[260px] shrink-0 snap-start flex-col rounded-2xl border border-border bg-card/70 p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 md:w-auto"
    >
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted text-xl">{room.icon}</span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{room.name}</p>
          <p className="text-xs text-muted-foreground">
            {room.lastMessageAt ? `Aktif ${timeAgo(room.lastMessageAt)}` : room.description}
          </p>
        </div>
      </div>

      <div className="mt-3 flex-1 rounded-xl bg-muted/40 px-3 py-2.5 text-sm">
        {room.lastMessage ? (
          isNameBlocked(room.lastMessageBy) ? (
            <p className="text-muted-foreground">Pesan disembunyikan</p>
          ) : spoiler ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <EyeOff className="h-4 w-4 shrink-0" /> Pesan berisi spoiler, buka untuk membaca
            </p>
          ) : (
            <>
              <p className="truncate text-xs font-semibold text-sky-800 dark:text-sky-300">{room.lastMessageBy}</p>
              <p className="line-clamp-2 text-foreground/80">{room.lastMessage}</p>
            </>
          )
        ) : (
          <p className="text-muted-foreground">Belum ada pesan. Jadi yang pertama!</p>
        )}
      </div>

      <span
        className={cn(
          "mt-3 flex items-center gap-1.5 text-xs font-medium text-primary group-hover:underline"
        )}
      >
        <MessageCircle className="h-3.5 w-3.5" /> Buka room
      </span>
    </Link>
  );
};

export default ChatPreview;
