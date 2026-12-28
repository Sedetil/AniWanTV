import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { findCover, isDeadCover, reachableCover, type CoverType } from "@/lib/covers";

/**
 * Cover yang bisa ditampilkan. Bila yang tersimpan kosong, dari server yang sudah
 * mati, atau gagal dimuat, dicarikan gantinya. `src` null = belum ada / tidak ketemu.
 */
export function useCover(type: CoverType, id: string, title: string, saved?: string | null) {
  const stored = saved && reachableCover(saved, id);
  const [failed, setFailed] = useState<string[]>([]);
  const storedOk = Boolean(stored) && !isDeadCover(stored) && !failed.includes(stored!);
  const { data } = useQuery({
    queryKey: ["cover", type, id],
    queryFn: () => findCover(type, id, title),
    enabled: !storedOk && Boolean(id && title),
    staleTime: Infinity,
    retry: 1,
  });
  const found = data && reachableCover(data.image, id);
  const src = storedOk ? stored! : found && !failed.includes(found) ? found : null;
  return {
    src,
    /** ID anime yang berlaku sekarang (sama dengan `id` bila tidak perlu diganti). */
    id: data?.id ?? id,
    onError: () => src && setFailed((old) => [...old, src]),
  };
}
