import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Flag, Loader2, UserCheck, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { REPORT_REASONS, sendReport, type ReportReason, type ReportTarget } from "@/api/moderation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useBlocks, useSetBlocked } from "@/hooks/useBlocks";

export interface ActionSubject {
  uid: string;
  name: string;
  target: ReportTarget;
}

/** Laporkan atau blokir pengguna lain. Terbuka selama `subject` terisi. */
export const UserActionsDialog = ({ subject, onClose }: { subject: ActionSubject | null; onClose: () => void }) => (
  <DialogPrimitive.Root open={Boolean(subject)} onOpenChange={(open) => !open && onClose()}>
    <DialogPrimitive.Portal>
      {/* Di HP, isi room chat memakai z-[10001]. */}
      <DialogPrimitive.Overlay className="fixed inset-0 z-[10002] bg-black/80" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className="fixed left-1/2 top-1/2 z-[10002] max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-lg"
      >
        {subject && <Actions subject={subject} onClose={onClose} />}
        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100" aria-label="Tutup">
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);

const message = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

const Actions = ({ subject, onClose }: { subject: ActionSubject; onClose: () => void }) => {
  const { uid, name, target } = subject;
  const { isBlocked } = useBlocks();
  const setBlocked = useSetBlocked();
  const [step, setStep] = useState<"menu" | "report" | "block">("menu");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const blocked = isBlocked(uid);

  const changeBlock = async (next: boolean) => {
    try {
      await setBlocked.mutateAsync({ uid, username: name, blocked: next });
      toast.success(next ? `${name} diblokir` : `Blokir ${name} dibuka`);
    } catch (error) {
      toast.error(message(error, "Gagal menyimpan blokir"));
    }
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    await work();
    onClose();
  };

  const report = (reason: ReportReason) =>
    run(async () => {
      try {
        await sendReport(target, reason);
        toast.success("Laporan terkirim. Terima kasih.");
      } catch (error) {
        toast.error(message(error, "Gagal mengirim laporan"));
      }
      // Tetap diblokir walaupun laporannya gagal terkirim.
      if (alsoBlock) await changeBlock(true);
    });

  const title = (text: string) => <DialogPrimitive.Title className="break-words pr-8 text-lg font-semibold">{text}</DialogPrimitive.Title>;
  const row = "h-auto w-full justify-start gap-3 whitespace-normal py-2.5 text-left";

  if (busy) {
    return (
      <div className="grid place-items-center py-8">
        <DialogPrimitive.Title className="sr-only">Menyimpan</DialogPrimitive.Title>
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (step === "report") {
    return (
      <>
        {title(target.kind === "profile" ? `Kenapa kamu melaporkan ${name}?` : "Apa yang salah dengan tulisan ini?")}
        <p className="mt-1 text-sm text-muted-foreground">Laporanmu dikirim ke admin. Orangnya tidak diberi tahu.</p>
        {!blocked && (
          <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
            <Checkbox checked={alsoBlock} onCheckedChange={(value) => setAlsoBlock(value === true)} />
            <span className="min-w-0 break-words">Blokir {name} juga</span>
          </label>
        )}
        <div className="mt-4 space-y-2">
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((reason) => (
            <Button key={reason} variant="outline" className={row} onClick={() => void report(reason)}>
              {REPORT_REASONS[reason]}
            </Button>
          ))}
        </div>
      </>
    );
  }

  if (step === "block") {
    return (
      <>
        {title(`Blokir ${name}?`)}
        <p className="mt-1 text-sm text-muted-foreground">
          Komentar, ulasan, dan pesannya tidak akan tampil untukmu, juga di aplikasi. Blokirnya bisa dibuka lagi di halaman Profil.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button variant="destructive" onClick={() => void run(() => changeBlock(true))}>
            Blokir
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      {title(name)}
      <div className="mt-4 space-y-2">
        <Button variant="outline" className={row} onClick={() => setStep("report")}>
          <Flag className="h-4 w-4" /> Laporkan
        </Button>
        {blocked ? (
          <Button variant="outline" className={row} onClick={() => void run(() => changeBlock(false))}>
            <UserCheck className="h-4 w-4" /> Buka blokir
          </Button>
        ) : (
          <Button variant="outline" className={row} onClick={() => setStep("block")}>
            <UserX className="h-4 w-4" /> Blokir
          </Button>
        )}
      </div>
    </>
  );
};
