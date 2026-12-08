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
import { Flame, Calendar, Award, Loader2, CheckCircle2, Gift, Clock } from "lucide-react";

interface CheckInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCheckInSuccess?: () => void;
}

export function CheckInDialog({ open, onOpenChange, onCheckInSuccess }: CheckInDialogProps) {
  const [status, setStatus] = useState<CheckInStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [timeUntilReset, setTimeUntilReset] = useState("");

  useEffect(() => {
    if (open) {
      loadStatus();
    }
  }, [open]);

  // Countdown timer untuk reset check-in
  useEffect(() => {
    if (!status?.canCheckIn && status?.lastCheckInDate) {
      const updateCountdown = () => {
        const now = new Date();
        const lastCheckIn = new Date(status.lastCheckInDate!);
        const tomorrow = new Date(lastCheckIn);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        
        const diff = tomorrow.getTime() - now.getTime();
        if (diff <= 0) {
          setTimeUntilReset("Sekarang!");
          return;
        }

        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        setTimeUntilReset(`${hours}j ${minutes}m`);
      };

      updateCountdown();
      const interval = setInterval(updateCountdown, 60000); // Update setiap 1 menit
      return () => clearInterval(interval);
    }
  }, [status]);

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
            {/* Visual Check-in Calendar (7-day cycle) */}
            <div className="rounded-lg border bg-card p-4">
              <p className="text-sm font-medium mb-3">Siklus 7 Hari</p>
              <div className="grid grid-cols-7 gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  // Completed hanya untuk hari yang SUDAH LEWAT (bukan hari ini)
                  const isCompleted = day < status.checkInCycle;
                  const isCurrent = day === status.checkInCycle;
                  const isSpecial = day === 7;
                  
                  return (
                    <div
                      key={day}
                      className={`
                        relative aspect-square rounded-lg border-2 flex flex-col items-center justify-center
                        ${isCompleted ? 'bg-green-50 border-green-500' : 'bg-muted border-muted'}
                        ${isCurrent && status.canCheckIn ? 'ring-2 ring-orange-500 ring-offset-2' : ''}
                      `}
                    >
                      <span className={`text-xs font-semibold ${isCompleted ? 'text-green-700' : 'text-muted-foreground'}`}>
                        {day}
                      </span>
                      {isCompleted && (
                        <CheckCircle2 className="h-4 w-4 text-green-600 absolute -top-1 -right-1" />
                      )}
                      {isSpecial && (
                        <Gift className="h-3 w-3 text-orange-500 absolute -bottom-0.5" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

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
          {status?.canCheckIn ? (
            // State: Bisa Check-in
            <Button
              onClick={handleCheckIn}
              disabled={isCheckingIn}
              className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-semibold"
            >
              {isCheckingIn ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  <Gift className="mr-2 h-4 w-4" />
                  Check-in Sekarang
                </>
              )}
            </Button>
          ) : (
            // State: Sudah Check-in
            <div className="space-y-3">
              <Button
                disabled
                className="w-full bg-green-100 text-green-700 cursor-not-allowed hover:bg-green-100"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Sudah Check-in Hari Ini
              </Button>
              {timeUntilReset && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground bg-muted rounded-lg p-2">
                  <Clock className="h-4 w-4" />
                  <span>Check-in berikutnya dalam: <strong>{timeUntilReset}</strong></span>
                </div>
              )}
            </div>
          )}
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
