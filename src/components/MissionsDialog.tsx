// ─── Missions Dialog Component ────────────────────────────────────────────────
// Dialog untuk misi harian: tonton episode & baca chapter.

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
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  getMissionsStatus,
  claimMissionReward,
  type MissionsStatus,
  type MissionType,
} from "@/services/missions";
import { Target, Tv, BookOpen, Loader2, Check, InfoIcon } from "lucide-react";

interface MissionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClaimSuccess?: () => void;
}

// Config dari tickets_config.json (hardcoded untuk web, bisa di-fetch nanti)
const WATCH_TARGET = 3;
const WATCH_REWARD = 1;
const READ_TARGET = 5;
const READ_REWARD = 1;
const DAILY_LIMIT = 2;

export function MissionsDialog({ open, onOpenChange, onClaimSuccess }: MissionsDialogProps) {
  const [status, setStatus] = useState<MissionsStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [claimingMission, setClaimingMission] = useState<MissionType | null>(null);

  useEffect(() => {
    if (open) {
      loadStatus();
    }
  }, [open]);

  const loadStatus = async () => {
    setIsLoading(true);
    try {
      const data = await getMissionsStatus(false); // Force refresh
      setStatus(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memuat status misi");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClaim = async (missionType: MissionType) => {
    setClaimingMission(missionType);
    try {
      const result = await claimMissionReward(missionType);

      if (result.success) {
        toast.success(result.message);
        await loadStatus();
        onClaimSuccess?.();
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengklaim reward");
    } finally {
      setClaimingMission(null);
    }
  };

  const renderMissionCard = (
    icon: React.ReactNode,
    title: string,
    current: number,
    target: number,
    reward: number,
    claimed: boolean,
    missionType: MissionType
  ) => {
    const completed = current >= target;
    const progress = Math.min(100, (current / target) * 100);

    return (
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-primary/10 p-2">{icon}</div>
            <div>
              <h4 className="font-semibold">{title}</h4>
              <p
                className={`text-sm font-medium ${
                  completed ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
                }`}
              >
                {current} / {target}
              </p>
            </div>
          </div>
        </div>

        <Progress value={progress} className="h-2" />

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Reward: 🎫 {reward} tiket</span>

          {claimed ? (
            <Badge variant="secondary" className="gap-1">
              <Check className="h-3 w-3" />
              Diklaim
            </Badge>
          ) : completed ? (
            <Button
              size="sm"
              onClick={() => handleClaim(missionType)}
              disabled={claimingMission !== null}
            >
              {claimingMission === missionType ? (
                <>
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  Proses...
                </>
              ) : (
                "Klaim"
              )}
            </Button>
          ) : (
            <Badge variant="outline" className="text-orange-600 dark:text-orange-400">
              Belum Selesai
            </Badge>
          )}
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Misi Harian
          </DialogTitle>
          <DialogDescription>Selesaikan misi untuk mendapatkan tiket!</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : status ? (
          <div className="space-y-4">
            {/* Watch Episodes Mission */}
            {renderMissionCard(
              <Tv className="h-5 w-5 text-primary" />,
              "Tonton Episode",
              status.watchEpisodes.count,
              WATCH_TARGET,
              WATCH_REWARD,
              status.watchEpisodes.claimed,
              "watchEpisodes"
            )}

            {/* Read Chapters Mission */}
            {renderMissionCard(
              <BookOpen className="h-5 w-5 text-primary" />,
              "Baca Chapter",
              status.readChapters.count,
              READ_TARGET,
              READ_REWARD,
              status.readChapters.claimed,
              "readChapters"
            )}

            {/* Daily Limit Info */}
            <div className="rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 p-3">
              <div className="flex items-start gap-2 text-sm">
                <InfoIcon className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium text-blue-900 dark:text-blue-100">
                    Batas reward harian: {status.dailyRewardCount}/{DAILY_LIMIT} tiket
                  </p>
                  <p className="text-blue-700 dark:text-blue-300 text-xs">
                    Bonus check-in hari ke-7 dan milestone tidak dihitung ke batas ini.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
