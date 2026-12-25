import { useQuery } from "@tanstack/react-query";
import { getNotices, type Notice } from "@/api/notices";

const isMaintenance = (n: Notice) => n.notice_type === "maintenance";

/** Notice aktif, dicek berkala (lebih sering selama maintenance agar cepat terbuka lagi). */
export function useNotices() {
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["notices"],
    queryFn: ({ signal }) => getNotices(signal),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data?.some(isMaintenance) ? 30_000 : 180_000),
  });
  return { notices: data, maintenance: data?.find(isMaintenance), isFetching, refetch };
}
