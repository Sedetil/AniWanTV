import { useState } from "react";
import { ServerOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recheckServer } from "@/lib/serverStatus";

/** Menggantikan seluruh web selama server tidak merespons. */
const ServerDownScreen = () => {
  const [checking, setChecking] = useState(false);
  const retry = async () => {
    setChecking(true);
    await recheckServer();
    setChecking(false);
  };
  return (
    <main role="alert" className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center text-foreground">
      <ServerOff className="h-20 w-20 text-primary" aria-hidden />
      <h1 className="mt-8 max-w-xl text-2xl font-bold md:text-3xl">Server sedang tidak merespons</h1>
      <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
        Anime, donghua, dan komik belum bisa dibuka untuk sementara. Gangguannya ada di server AniWanTV, bukan di
        perangkat atau internetmu.
      </p>
      <Button onClick={retry} disabled={checking} className="mt-8 rounded-full">
        {checking ? "Memeriksa..." : "Coba lagi"}
      </Button>
      <p className="mt-6 text-xs text-muted-foreground">Halaman terbuka sendiri setelah server kembali normal.</p>
    </main>
  );
};

export default ServerDownScreen;
