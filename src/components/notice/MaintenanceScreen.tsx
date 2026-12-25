import { Construction } from "lucide-react";
import type { Notice } from "@/api/notices";
import { Button } from "@/components/ui/button";
import { noticeUrl } from "@/lib/notices";

interface Props {
  notice: Notice;
  checking: boolean;
  onRetry: () => void;
}

/** Menggantikan seluruh web selama maintenance aktif. */
const MaintenanceScreen = ({ notice, checking, onRetry }: Props) => {
  const url = noticeUrl(notice);
  const label = notice.button_text?.trim();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center text-foreground">
      <Construction className="h-20 w-20 text-amber-500" aria-hidden />
      <h1 className="mt-8 max-w-xl text-2xl font-bold md:text-3xl">{notice.title}</h1>
      <p className="mt-4 max-w-md whitespace-pre-line leading-relaxed text-muted-foreground">{notice.message}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={onRetry} disabled={checking} className="rounded-full bg-amber-500 text-black hover:bg-amber-400">
          {checking ? "Memeriksa..." : "Coba lagi"}
        </Button>
        {url && (
          <Button asChild variant="outline" className="rounded-full">
            <a href={url} target="_blank" rel="noopener noreferrer">
              {!label || label === "OK" ? "Info selengkapnya" : label}
            </a>
          </Button>
        )}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">Halaman terbuka sendiri setelah maintenance selesai.</p>
    </main>
  );
};

export default MaintenanceScreen;
