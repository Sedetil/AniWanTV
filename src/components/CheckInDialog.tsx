// ─── Dialog check-in harian ───────────────────────────────────────────────────
// Siklus 7 hari (hari terakhir bonus), streak berturut-turut, milestone & badge.
// Semua angka dari backend (tickets_config.json), dialog hanya menampilkan.

import { useEffect, useState } from "react";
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
import { Award, Calendar, Check, Clock, Flame, Gift, Loader2 } from "lucide-react";
import { useCheckInMutation, useCheckInStatus } from "@/hooks/useRewards";
import { cn } from "@/lib/utils";

interface CheckInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Sisa waktu sampai pukul 00.00 WIB berikutnya (reset check-in di backend). */
function untilNextWibMidnight(now = Date.now()) {
  const wib = new Date(now + WIB_OFFSET_MS);
  const nextMidnightUtc =
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + 1) - WIB_OFFSET_MS;
  const diff = Math.max(0, nextMidnightUtc - now);
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  return `${hours} jam ${minutes} menit`;
}

export function CheckInDialog({ open, onOpenChange }: CheckInDialogProps) {
  const { data: status, isLoading, isError, refetch } = useCheckInStatus(open);
  const checkIn = useCheckInMutation();
  const [countdown, setCountdown] = useState(() => untilNextWibMidnight());

  // Selalu ambil status terbaru saat dialog dibuka.
  useEffect(() => {
    if (open) void refetch();
  }, [open, refetch]);

  const checkedInToday = status ? !status.canCheckIn : false;
  useEffect(() => {
    if (!open || !checkedInToday) return;
    setCountdown(untilNextWibMidnight());
    const timer = setInterval(() => setCountdown(untilNextWibMidnight()), 30_000);
    return () => clearInterval(timer);
  }, [open, checkedInToday]);

  const handleCheckIn = async () => {
    try {
      const result = await checkIn.mutateAsync();
      if (result.success) {
        toast.success(result.message, {
          description: result.milestoneReward
            ? `Badge baru: ${result.milestoneReward.badge} (+${result.milestoneReward.reward} tiket)`
            : undefined,
          duration: 5000,
        });
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal melakukan check-in");
    }
  };

  const cycleLength = status?.cycleLength ?? 7;
  const dailyReward = status?.rewards?.dailyReward ?? 1;
  const bonus = status?.rewards?.day7Bonus ?? 2;
  // Backend lama (tanpa completedDays): checkInCycle = hari BERIKUTNYA yang
  // akan diklaim, dan kembali ke 1 setelah hari ke-7.
  const legacyCompleted = (() => {
    if (!status) return 0;
    const next = status.checkInCycle ?? 1;
    if (next <= 1) return checkedInToday && status.currentStreak > 0 ? cycleLength : 0;
    return next - 1;
  })();
  const completedDays = Math.min(cycleLength, status?.completedDays ?? legacyCompleted);
  const todayDay = status?.todayCycleDay ?? (checkedInToday ? completedDays : completedDays + 1);
  const next = status?.nextMilestone;
  const badges = status?.badges ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Check-in Harian
          </DialogTitle>
          <DialogDescription>Check-in setiap hari untuk tiket gratis dan badge streak.</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : isError || !status ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Gagal memuat status check-in.
            <Button variant="link" onClick={() => refetch()}>Coba lagi</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Streak */}
            <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-4">
              <div
                className={cn(
                  "flex h-14 w-14 shrink-0 items-center justify-center rounded-full",
                  status.currentStreak > 0 ? "bg-orange-500/15 text-orange-500" : "bg-muted text-muted-foreground"
                )}
              >
                <Flame className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-bold leading-none">
                  {status.currentStreak} <span className="text-base font-semibold">hari</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {status.currentStreak === 0
                    ? "Mulai streak baru hari ini!"
                    : checkedInToday
                      ? "Streak aman untuk hari ini."
                      : "Check-in hari ini agar streak tidak putus."}
                </p>
              </div>
            </div>

            {/* Siklus 7 hari */}
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="font-medium">Siklus {cycleLength} hari</span>
                <span className="text-muted-foreground">
                  Hari ke-{Math.min(todayDay, cycleLength)}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: cycleLength }, (_, i) => i + 1).map((day) => {
                  const done = day <= completedDays;
                  const isToday = day === todayDay;
                  const isBonus = day === cycleLength;
                  const reward = dailyReward + (isBonus ? bonus : 0);
                  return (
                    <div
                      key={day}
                      className={cn(
                        "flex aspect-[3/4] flex-col items-center justify-center gap-0.5 rounded-md border text-xs transition-colors",
                        done
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : "border-border bg-muted/40 text-muted-foreground",
                        isToday && !done && "border-orange-500 ring-2 ring-orange-500/40 text-foreground",
                        isBonus && !done && "border-amber-500/60"
                      )}
                    >
                      {done ? <Check className="h-4 w-4" /> : isBonus ? <Gift className="h-4 w-4 text-amber-500" /> : <span className="font-semibold">{day}</span>}
                      <span className={cn("text-[10px] font-semibold", isBonus && !done && "text-amber-500")}>
                        +{reward}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Hari 1–{cycleLength - 1}: +{dailyReward} tiket · Hari {cycleLength}: +{dailyReward + bonus} tiket
              </p>
            </div>

            {/* Milestone berikutnya */}
            {next && (
              <div className="rounded-lg border border-border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">Milestone berikutnya: {next.badge}</span>
                  <span className="shrink-0 font-semibold text-primary">+{next.reward} tiket</span>
                </div>
                <Progress value={Math.min(100, (status.currentStreak / next.days) * 100)} className="h-2" />
                <p className="text-xs text-muted-foreground">
                  {status.currentStreak}/{next.days} hari ·{" "}
                  {!checkedInToday && next.remainingDays <= 1
                    ? "check-in hari ini untuk meraihnya!"
                    : `${next.remainingDays} hari lagi`}
                </p>
              </div>
            )}

            {/* Badge permanen */}
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <Award className="h-4 w-4 text-amber-500" /> Badge kamu
              </div>
              {badges.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {badges.map((b) => (
                    <span
                      key={b.days}
                      className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-500"
                      title={`Streak ${b.days} hari`}
                    >
                      {b.badge}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Belum ada. Check-in 3 hari berturut-turut untuk badge pertama.
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {status && !checkedInToday ? (
            <Button
              onClick={handleCheckIn}
              disabled={checkIn.isPending}
              className="w-full bg-gradient-to-r from-orange-500 to-red-500 font-semibold text-white hover:from-orange-600 hover:to-red-600"
            >
              {checkIn.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memproses…</>
              ) : (
                <><Gift className="mr-2 h-4 w-4" /> Check-in Sekarang</>
              )}
            </Button>
          ) : status ? (
            <>
              <Button disabled className="w-full border border-primary/40 bg-primary/15 text-primary disabled:opacity-100">
                <Check className="mr-2 h-4 w-4" /> Sudah check-in hari ini
              </Button>
              <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> Check-in berikutnya dalam {countdown} (00.00 WIB)
              </p>
            </>
          ) : null}
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
