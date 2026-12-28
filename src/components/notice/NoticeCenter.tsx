import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Info, ShieldAlert, TriangleAlert, X } from "lucide-react";
import type { Notice } from "@/api/notices";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useNotices } from "@/hooks/useNotices";
import { canCloseNotice, hideNotice, isNoticeHidden, noticeKey, noticeUrl } from "@/lib/notices";
import { cn } from "@/lib/utils";

const styles = {
  warning: { icon: TriangleAlert, border: "border-amber-500", text: "text-amber-500", button: "bg-amber-500 text-black hover:bg-amber-400" },
  emergency: { icon: ShieldAlert, border: "border-2 border-red-600", text: "text-red-500", button: "bg-red-600 text-white hover:bg-red-500" },
} as const;

/** Sambutan dan info menunggu sebentar supaya halamannya terlihat dulu. */
const GREETING_DELAY_MS = 6000;

/** Notice admin: info → banner, popup/warning/emergency → pop-up. Tipe update khusus aplikasi. */
const NoticeCenter = () => {
  const { notices } = useNotices();
  const { pathname } = useLocation();
  const [dialog, setDialog] = useState<Notice | null>(null);
  const [info, setInfo] = useState<Notice | null>(null);
  const [neverAgain, setNeverAgain] = useState(false);
  const started = useRef(false);
  const greeted = useRef(false);
  const [greet, setGreet] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setGreet(true), GREETING_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!notices) return;
    const pick = (...types: Notice["notice_type"][]) =>
      notices.find((n) => types.includes(n.notice_type) && !isNoticeHidden(n)) ?? null;

    // Emergency boleh menyela kapan saja; yang lain hanya saat web baru dibuka.
    const emergency = pick("emergency");
    if (!started.current) {
      started.current = true;
      const urgent = emergency ?? pick("warning");
      if (urgent) {
        // Satu pop-up saja saat web dibuka: sambutan tidak menyusul peringatan.
        setDialog(urgent);
        greeted.current = true;
        setInfo(pick("info"));
      }
    } else if (emergency) {
      setDialog((current) => (current && noticeKey(current) === noticeKey(emergency) ? current : emergency));
    }
    if (greet && !greeted.current) {
      greeted.current = true;
      setInfo(pick("info"));
      setDialog((current) => current ?? pick("popup"));
    }
  }, [notices, greet]);

  const closeDialog = () => {
    if (!dialog) return;
    hideNotice(dialog, neverAgain);
    setNeverAgain(false);
    setDialog(null);
  };
  const closeInfo = () => {
    if (info) hideNotice(info, true);
    setInfo(null);
  };

  const style = dialog && dialog.notice_type in styles ? styles[dialog.notice_type as keyof typeof styles] : null;
  const isEmergency = dialog?.notice_type === "emergency";
  const canClose = dialog ? canCloseNotice(dialog) : true;
  const dialogUrl = dialog && noticeUrl(dialog);
  const infoUrl = info && noticeUrl(info);
  const infoLabel = info?.button_text?.trim();

  return (
    <>
      {info && !/^\/(watch|read)\//.test(pathname) && (
        <div
          role="status"
          className={cn(
            "fixed inset-x-3 z-40 mx-auto flex max-w-xl items-start gap-3 rounded-2xl border border-sky-500/50 bg-card p-4 pr-11 shadow-xl shadow-black/30 animate-fade-in",
            // Detail komik: breadcrumb tepat di bawah header, jadi banner turun sedikit.
            pathname.startsWith("/comic/") ? "top-[7.5rem] md:top-40" : "top-20 md:top-24"
          )}
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-500" aria-hidden />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{info.title}</p>
            <p className="mt-0.5 whitespace-pre-line text-muted-foreground">{info.message}</p>
            {infoUrl && (
              <a href={infoUrl} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block font-medium text-sky-500 hover:underline">
                {!infoLabel || infoLabel === "OK" ? "Selengkapnya" : infoLabel}
              </a>
            )}
          </div>
          <button
            onClick={closeInfo}
            aria-label="Tutup informasi"
            className="absolute right-2 top-2 rounded-full p-2 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <AlertDialog open={dialog !== null} onOpenChange={(open) => !open && canClose && closeDialog()}>
        {dialog && (
          <AlertDialogContent
            className={cn(
              "max-h-[90vh] w-[calc(100%-2rem)] max-w-md justify-items-center gap-0 overflow-y-auto rounded-2xl p-0 text-center",
              style?.border
            )}
          >
            {dialog.image_url && (
              <img
                src={dialog.image_url}
                alt=""
                className="max-h-52 w-full object-cover"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            )}
            <div className="w-full p-6">
              {style && <style.icon className={cn("mx-auto mb-3 h-12 w-12", style.text)} aria-hidden />}
              <AlertDialogTitle className="text-xl">{dialog.title}</AlertDialogTitle>
              <AlertDialogDescription className="mt-3 whitespace-pre-line leading-relaxed">
                {dialog.message}
              </AlertDialogDescription>
              {canClose && !isEmergency && (
                <label className="mt-5 flex cursor-pointer items-center justify-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={neverAgain}
                    onChange={(e) => setNeverAgain(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Jangan tampilkan lagi
                </label>
              )}
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {canClose && (
                  <Button variant="outline" className="rounded-full" onClick={closeDialog}>
                    {isEmergency ? "Saya mengerti" : "Tutup"}
                  </Button>
                )}
                {dialogUrl && (
                  <Button asChild className={cn("rounded-full", style?.button)}>
                    <a href={dialogUrl} target="_blank" rel="noopener noreferrer" onClick={() => canClose && closeDialog()}>
                      {dialog.button_text?.trim() || "Buka"}
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </>
  );
};

export default NoticeCenter;
