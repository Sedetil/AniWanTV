import { apiRequest } from "./client";

export interface Notice {
  id: number;
  /** Berubah bila isinya diedit admin; dipakai untuk mengingat yang sudah ditutup. */
  key?: string;
  title: string;
  message: string;
  notice_type: "popup" | "info" | "warning" | "update" | "maintenance" | "emergency";
  image_url: string | null;
  action_url: string | null;
  button_text: string | null;
  is_dismissible: number | boolean;
  cooldown_hours: number | null;
}

/** Notice aktif dari dashboard admin, sudah terurut dari yang terpenting. */
export async function getNotices(signal?: AbortSignal): Promise<Notice[]> {
  const data = await apiRequest<Partial<Notice> & { show_notice?: boolean; notices?: Notice[] }>(
    `/api/v2/app-notice?platform=web&t=${Date.now()}`,
    { signal }
  );
  // Backend versi lama hanya mengirim satu notice di tingkat atas.
  return data.notices ?? (data.show_notice ? [data as Notice] : []);
}
