import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBlocks, useSetBlocked } from "@/hooks/useBlocks";

/** Daftar akun yang diblokir, untuk membuka blokirnya. */
export const BlockedUsersDialog = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { blocked } = useBlocks();
  const setBlocked = useSetBlocked();
  const users = [...blocked].sort((a, b) => a.username.localeCompare(b.username, "id"));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Akun yang diblokir</DialogTitle>
        </DialogHeader>
        {users.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada akun yang kamu blokir.</p>
        ) : (
          <ul className="max-h-[60dvh] divide-y divide-border overflow-y-auto">
            {users.map((u) => (
              <li key={u.uid} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate">{u.username}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  disabled={setBlocked.isPending}
                  onClick={() =>
                    setBlocked.mutate(
                      { ...u, blocked: false },
                      {
                        onSuccess: () => toast.success(`Blokir ${u.username} dibuka`),
                        onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal membuka blokir"),
                      }
                    )
                  }
                >
                  Buka blokir
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
};
