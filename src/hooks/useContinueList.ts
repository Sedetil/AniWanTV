import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { getContinueList } from "@/services/continueList";

/** Judul terakhir yang ditonton dan dibaca akun ini, dari semua perangkat. Tamu: tidak dimuat. */
export const useContinueList = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["continueList", user?.uid ?? "guest"],
    queryFn: () => getContinueList(50),
    enabled: Boolean(user),
    staleTime: 30_000,
    // Kembali ke tab setelah menonton di HP → daftar ikut diperbarui.
    refetchOnWindowFocus: true,
  });
};
