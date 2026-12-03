import { Server } from "lucide-react";
import { cn } from "@/lib/utils";
import { COMIC_SERVERS, useComicProvider } from "@/hooks/useComicProvider";

/** Pilih Server 1 (Komikindo) / Server 2 (Shinigami), seperti ComicServerSelectionSheet di app. */
const ComicServerToggle = ({ className }: { className?: string }) => {
  const [provider, setProvider] = useComicProvider();
  const active = COMIC_SERVERS.find((s) => s.id === provider);

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1" role="radiogroup" aria-label="Server komik">
        <Server className="ml-1.5 mr-1 h-4 w-4 text-muted-foreground" aria-hidden />
        {COMIC_SERVERS.map((s) => (
          <button
            key={s.id}
            role="radio"
            aria-checked={s.id === provider}
            onClick={() => setProvider(s.id)}
            className={cn(
              "rounded-md px-3 py-1 text-sm font-medium transition-colors",
              s.id === provider ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {s.name}
          </button>
        ))}
      </div>
      {active && <p className="text-xs text-muted-foreground">{active.description}</p>}
    </div>
  );
};

export default ComicServerToggle;
