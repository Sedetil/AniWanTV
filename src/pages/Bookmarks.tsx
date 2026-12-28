import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark as BookmarkType } from "@/types/bookmark";
import {
  bookmarkErrorMessage,
  reloadBookmarks,
  removeBookmark,
  setBookmarkCategory,
  useBookmarkState,
} from "@/services/bookmarks";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bookmark as BookmarkIcon, Trash2, Edit, Tv, Book, ChevronRight, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { m as motion, AnimatePresence } from "framer-motion";
import CoverImage from "@/components/CoverImage";
import { useCover } from "@/hooks/useCover";

const Bookmarks = () => {
  const { status, items: bookmarks } = useBookmarkState();
  const [activeTab, setActiveTab] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("");

  const filteredBookmarks = useMemo(() => {
    if (activeTab === "all") return bookmarks;
    if (activeTab === "anime" || activeTab === "komik") return bookmarks.filter((b) => b.type === activeTab);
    return bookmarks.filter((b) => b.category === activeTab);
  }, [bookmarks, activeTab]);

  const handleRemoveBookmark = async (id: string) => {
    try {
      await removeBookmark(id);
      toast.success("Bookmark dihapus");
    } catch (error) {
      toast.error(bookmarkErrorMessage(error));
    }
  };

  const handleUpdateCategory = async (id: string, category: BookmarkType["category"]) => {
    setEditingId(null);
    setSelectedCategory("");
    try {
      await setBookmarkCategory(id, category);
      toast.success(`Dipindah ke "${category}"`);
    } catch (error) {
      toast.error(bookmarkErrorMessage(error));
    }
  };

  const getCategoryColor = (category: BookmarkType["category"]) => {
    switch (category) {
      case "Sedang Dibaca":
        return "bg-blue-500";
      case "Sedang Ditonton":
        return "bg-purple-500";
      case "Favorit":
        return "bg-red-500";
      case "Selesai":
        return "bg-green-500";
      case "Ingin Ditonton":
        return "bg-yellow-500";
      case "Ingin Dibaca":
        return "bg-orange-500";
      default:
        return "bg-gray-500";
    }
  };

  const getProgressText = (bookmark: BookmarkType) => {
    const type = bookmark.type === "anime" ? "Episode" : "Chapter";
    return `${type} ${bookmark.lastProgress}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getBookmarkUrl = (bookmark: BookmarkType) => {
    if (bookmark.type === "anime") {
      return `/anime/${encodeURIComponent(bookmark.id)}`;
    } else {
      return `/comic/${encodeURIComponent(bookmark.id)}`;
    }
  };

  const categories: BookmarkType["category"][] = [
    "Sedang Dibaca",
    "Sedang Ditonton",
    "Favorit",
    "Selesai",
    "Ingin Ditonton",
    "Ingin Dibaca",
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-16 md:pt-20 lg:pt-24 pb-safe-area md:pb-0">
        <div className="container mx-auto px-4 py-6 md:py-8 overflow-x-hidden">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <BookmarkIcon className="h-6 w-6 text-primary" />
              <h1 className="text-2xl md:text-3xl font-bold">Bookmark Saya</h1>
            </div>
            {status === "ready" && (
              <Badge variant="secondary" className="text-sm">
                {bookmarks.length} judul
              </Badge>
            )}
          </div>

          {status === "guest" ? (
            <div className="text-center py-16">
              <BookmarkIcon className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">Masuk untuk melihat bookmark</h2>
              <p className="text-muted-foreground mb-6">
                Bookmark disimpan di akunmu, jadi sama di web dan di aplikasi mana pun kamu masuk.
              </p>
              <Button asChild>
                <Link to="/login" state={{ from: "/bookmarks" }}>Masuk</Link>
              </Button>
            </div>
          ) : status === "loading" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4" role="status" aria-label="Memuat bookmark">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="h-40 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : status === "error" ? (
            <div className="text-center py-16">
              <h2 className="text-xl font-semibold mb-2">Gagal memuat bookmark</h2>
              <p className="text-muted-foreground mb-6">Periksa koneksi lalu coba lagi.</p>
              <Button onClick={() => void reloadBookmarks()} className="gap-2">
                <RotateCw className="h-4 w-4" /> Coba lagi
              </Button>
            </div>
          ) : bookmarks.length === 0 ? (
            <div className="text-center py-16">
              <BookmarkIcon className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">Belum ada bookmark</h2>
              <p className="text-muted-foreground mb-6">
                Simpan anime dan komik favoritmu supaya mudah dilanjutkan.
              </p>
              <Link to="/">
                <Button>Jelajahi anime & komik</Button>
              </Link>
            </div>
          ) : (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              {/* HP: satu baris yang bisa digeser; tinggi h-10 bawaan membuat grid 2 kolom menimpa kartu. */}
              <TabsList className="flex w-full justify-start overflow-x-auto scrollbar-hide mb-6 lg:grid lg:grid-cols-9">
                <TabsTrigger value="all">Semua</TabsTrigger>
                <TabsTrigger value="anime">Anime</TabsTrigger>
                <TabsTrigger value="komik">Komik</TabsTrigger>
                <TabsTrigger value="Sedang Dibaca">Sedang Dibaca</TabsTrigger>
                <TabsTrigger value="Sedang Ditonton">Sedang Ditonton</TabsTrigger>
                <TabsTrigger value="Favorit">Favorit</TabsTrigger>
                <TabsTrigger value="Selesai">Selesai</TabsTrigger>
                <TabsTrigger value="Ingin Ditonton">Ingin Ditonton</TabsTrigger>
                <TabsTrigger value="Ingin Dibaca">Ingin Dibaca</TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab} className="space-y-4">
                {filteredBookmarks.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Belum ada bookmark di kategori ini.</p>
                  </div>
                ) : (
                  <motion.div
                    layout
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                  >
                    <AnimatePresence>
                      {filteredBookmarks.map((bookmark) => (
                        <motion.div
                          key={bookmark.id}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{
                            opacity: 0,
                            scale: 0.8,
                            transition: { duration: 0.2 }
                          }}
                          layout
                          transition={{
                            type: "spring",
                            stiffness: 300,
                            damping: 24
                          }}
                        >
                          <Card className="overflow-hidden hover:shadow-md transition-shadow">
                        <CardContent className="p-0">
                          <div className="flex">
                            <div className="w-20 min-h-28 self-stretch flex-shrink-0 bg-muted">
                              <BookmarkCover bookmark={bookmark} />
                            </div>
                            <div className="flex-1 min-w-0 p-3 flex flex-col">
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  {bookmark.type === "anime" ? (
                                    <Tv className="h-4 w-4 text-primary" />
                                  ) : (
                                    <Book className="h-4 w-4 text-primary" />
                                  )}
                                  <Badge
                                    variant="secondary"
                                    className={`text-xs text-white truncate ${getCategoryColor(bookmark.category)}`}
                                  >
                                    {bookmark.category}
                                  </Badge>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    aria-label="Ubah kategori"
                                    onClick={() => {
                                      setEditingId(bookmark.id);
                                      setSelectedCategory(bookmark.category);
                                    }}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    aria-label="Hapus bookmark"
                                    onClick={() => handleRemoveBookmark(bookmark.id)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>

                              {editingId === bookmark.id ? (
                                <div className="mb-2">
                                  <Select
                                    value={selectedCategory}
                                    onValueChange={(value) =>
                                      handleUpdateCategory(bookmark.id, value as BookmarkType["category"])
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {categories.map((category) => (
                                        <SelectItem key={category} value={category}>
                                          {category}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              ) : (
                                <Link
                                  to={getBookmarkUrl(bookmark)}
                                  className="block mb-2 hover:text-primary transition-colors"
                                >
                                  <h3 className="font-medium text-sm line-clamp-2">{bookmark.title}</h3>
                                </Link>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-muted-foreground">
                                <span>{getProgressText(bookmark)}</span>
                                <span>{formatDate(bookmark.updatedAt)}</span>
                              </div>

                              <Link to={getBookmarkUrl(bookmark)} className="block mt-auto pt-2">
                                <Button variant="outline" size="sm" className="w-full h-7 text-xs">
                                  Continue
                                  <ChevronRight className="h-3 w-3 ml-1" />
                                </Button>
                              </Link>
                            </div>
                          </div>
                          </CardContent>
                        </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

const BookmarkCover = ({ bookmark }: { bookmark: { id: string; title: string; type: string; imageUrl?: string | null } }) => {
  const cover = useCover(bookmark.type === "anime" ? "anime" : "comic", bookmark.id, bookmark.title, bookmark.imageUrl);
  return cover.src ? (
    <CoverImage src={cover.src} alt={bookmark.title} onError={cover.onError} className="w-full h-full object-cover" />
  ) : null;
};

export default Bookmarks;