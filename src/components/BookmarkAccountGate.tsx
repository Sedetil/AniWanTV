import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bookmark as BookmarkIcon, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reloadBookmarks, useBookmarkState } from "@/services/bookmarks";

/**
 * Bookmark tersimpan di akun: tamu diarahkan login, saat memuat tampil
 * placeholder, dan bila gagal ada tombol coba lagi. `children` hanya tampil
 * ketika daftar bookmark akun sudah siap.
 */
const BookmarkAccountGate = ({ from, children }: { from: string; children: ReactNode }) => {
  const { status } = useBookmarkState();
  if (status === "guest") {
    return (
      <Button asChild variant="outline" className="w-full gap-2">
        <Link to="/login" state={{ from }}>
          <BookmarkIcon className="h-4 w-4" /> Masuk untuk bookmark
        </Link>
      </Button>
    );
  }
  if (status === "loading") {
    return <div className="h-10 rounded-md bg-muted animate-pulse" role="status" aria-label="Memuat bookmark" />;
  }
  if (status === "error") {
    return (
      <Button variant="outline" className="w-full gap-2" onClick={() => void reloadBookmarks()}>
        <RotateCw className="h-4 w-4" /> Gagal memuat bookmark, coba lagi
      </Button>
    );
  }
  return <>{children}</>;
};

export default BookmarkAccountGate;
