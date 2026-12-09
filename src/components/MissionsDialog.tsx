// ─── Dialog misi harian ───────────────────────────────────────────────────────
// Satu misi aktivitas: tonton N episode ATAU baca M chapter hari ini → +tiket.
// Progres dihitung backend dari video / chapter yang benar-benar dibuka.

import { useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { BookOpen, Check, Gift, Info, Loader2, Target, Tv } from "lucide-react";
import { useClaimMission, useMissionsStatus } from "@/hooks/useRewards";
import { cn } from "@/lib/utils";

interface MissionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ProgressRow = ({
  icon,
  label,
  count,
  target,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  target: number;
}) => {
  const done = count >= target;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2">
          {icon}
          {label}
        </span>
        <span className={cn("font-semibold tabular-nums", done ? "text-primary" : "text-muted-foreground")}>
          {Math.min(count, target)}/{target}
        </span>
      </div>
      <Progress value={Math.min(100, (count / target) * 100)} className="h-2" />
    </div>
  );
};

export function MissionsDialog({ open, onOpenChange }: MissionsDialogProps) {
  const { data: status, isLoading, isError, refetch } = useMissionsStatus(open);
  const claim = useClaimMission();

  useEffect(() => {
    if (open) void refetch();
  }, [open, refetch]);

  const activity = status?.activity;
  const watchTarget = activity?.watchTarget ?? 3;
  const readTarget = activity?.readTarget ?? 5;
  const reward = activity?.reward ?? 1;
  const watchCount = status?.watchEpisodes.count ?? 0;
  const readCount = status?.readChapters.count ?? 0;
  const completed = activity?.completed ?? (watchCount >= watchTarget || readCount >= readTarget);
  const claimed = activity?.claimed ?? Boolean(status?.watchEpisodes.claimed || status?.readChapters.claimed);
  const limit = status?.dailyRewardLimit ?? 2;
  const used = status?.dailyRewardCount ?? 0;
  const limitReached = !claimed && used + reward > limit;

  const handleClaim = async () => {
    try {
      const result = await claim.mutateAsync();
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengklaim hadiah");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Misi Harian
          </DialogTitle>
          <DialogDescription>Selesaikan salah satu target hari ini untuk tiket gratis.</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : isError || !status ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Gagal memuat misi.
            <Button variant="link" onClick={() => refetch()}>Coba lagi</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className={cn(
                "space-y-4 rounded-lg border bg-card p-4",
                claimed ? "border-primary/40" : completed ? "border-orange-500 ring-2 ring-orange-500/30" : "border-border"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold">Penonton & pembaca aktif</h4>
                  <p className="text-xs text-muted-foreground">
                    Tonton {watchTarget} episode <span className="font-semibold">atau</span> baca {readTarget} chapter
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
                  +{reward} tiket
                </span>
              </div>

              <ProgressRow icon={<Tv className="h-4 w-4 text-primary" />} label="Episode ditonton" count={watchCount} target={watchTarget} />
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> atau <span className="h-px flex-1 bg-border" />
              </div>
              <ProgressRow icon={<BookOpen className="h-4 w-4 text-primary" />} label="Chapter dibaca" count={readCount} target={readTarget} />

              {claimed ? (
                <Button disabled className="w-full border border-primary/40 bg-primary/15 text-primary disabled:opacity-100">
                  <Check className="mr-2 h-4 w-4" /> Hadiah hari ini sudah diklaim
                </Button>
              ) : completed ? (
                <Button
                  onClick={handleClaim}
                  disabled={claim.isPending || limitReached}
                  className="w-full bg-gradient-to-r from-orange-500 to-red-500 font-semibold text-white hover:from-orange-600 hover:to-red-600"
                >
                  {claim.isPending ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memproses…</>
                  ) : limitReached ? (
                    "Batas harian tercapai"
                  ) : (
                    <><Gift className="mr-2 h-4 w-4" /> Klaim +{reward} tiket</>
                  )}
                </Button>
              ) : (
                <p className="text-center text-xs text-muted-foreground">
                  Episode dihitung saat videonya diputar, chapter saat dibuka (saat login).
                </p>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Tiket harian terpakai: <span className="font-semibold text-foreground">{used}/{limit}</span> (check-in +
                misi). Bonus hari ke-7 dan milestone streak tidak dihitung. Misi diulang setiap 00.00 WIB.
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
