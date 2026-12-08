// ─── Check-in Dialog Component ───────────────────────────────────────────────
// Dialog untuk check-in harian, menampilkan streak dan milestone rewards.

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  getCheckInStatus,
  performCheckIn,
  type CheckInStatus,
  type CheckInResult,
} from "@/services/checkin";
import { Flame, Calendar, Award, Loader2 } from "lucide-react";

interface CheckInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCheckInSuccess?: () => void;
}

export function CheckInDialog({ open, onOpenChange, onCheckInSuccess }: CheckInDialogProps) {
  const [status, setStatus] = useState<CheckInStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingIn, setIsCheckingIn] = useState(false);

  useEffect(() => {
    if (open) {
      loadStatus();
    }
  }, [open]);

  const loadStatus = async () => {
    setIsLoading(true);
    try {
      const data = await getCheckInStatus(false); // Force refresh
      setStatus(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memuat status check-in");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckIn = async () => {
    setIsCheckingIn(true);
    try {
      const result: CheckInResult = await performCheckIn();

      if (result.success) {
        // Show success message
        toast.success(result.message, {
          description: result.milestoneReward
            ? `🎉 ${result.milestoneReward.badge} - Bonus +${result.milestoneReward.reward} tiket!`
            : undefined,
          duration: 5000,
        });

        // Reload status
        await loadStatus();

        // Notify parent
        onCheckInSuccess?.();
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal melakukan check-in");
    } finally {
      setIsCheckingIn(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Check-in Harian
          </DialogTitle>
          <DialogDescription>
            Check-in setiap hari untuk mendapatkan tiket gratis!
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : status ? (
          <div className="space-y-4">
            {/* Streak & Cycle Info */}
            <div className="rounded-lg border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Flame className="h-4 w-4 text-orange-500" />
                  <span className="text-muted-foreground">Streak saat ini:</span>
                </div>
                <span className="text-lg font-bold">{status.currentStreak} hari</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-blue-500" />
                  <span className="text-muted-foreground">Siklus check-in:</span>
                </div>
                <span className="font-semibold">Hari ke-{status.checkInCycle}</span>
              </div>

              {status.claimedMilestones.length > 0 && (
                <div className="pt-2 border-t">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <Award className="h-4 w-4" />
                    Milestone tercapai:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {status.claimedMilestones.map((days) => (
                      <Badge key={days} variant="secondary">
                        {days} hari
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Info Box */}
            <div className="rounded-lg bg-muted p-3 text-sm space-y-1">
              <p className="font-medium">Hadiah check-in:</p>
              <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                <li>Hari 1-6: +1 tiket</li>
                <li>Hari 7: +3 tiket (bonus!)</li>
                <li>Milestone streak: hadiah tambahan</li>
              </ul>
            </div>
          </div>
        ) : null}

        <DialogFooter className="flex-col sm:flex-col gap-2">
          <Button
            onClick={handleCheckIn}
            disabled={!status?.canCheckIn || isCheckingIn}
            className="w-full"
          >
            {isCheckingIn ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Memproses...
              </>
            ) : status?.canCheckIn ? (
              "Check-in Sekarang"
            ) : (
              "Sudah Check-in Hari Ini ✓"
            )}
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
