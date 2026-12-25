import type { Notice } from "@/api/notices";

const HIDDEN_KEY = "aniwan.hiddenNotices";
const EMERGENCY_KEY = "aniwan.emergencySeen";

export const noticeKey = (n: Notice) => String(n.key ?? n.id);

/** Hanya tautan http(s); selain itu tombol tidak ditampilkan. */
export const noticeUrl = (n: Notice) =>
  /^https?:\/\//i.test(n.action_url ?? "") ? n.action_url! : null;

/** Tanpa tombol aksi, notice selalu bisa ditutup agar pengunjung tidak terjebak. */
export const canCloseNotice = (n: Notice) => Boolean(n.is_dismissible) || !noticeUrl(n);

const read = <T>(storage: () => Storage, key: string, fallback: T): T => {
  try {
    return JSON.parse(storage().getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
};
const write = (storage: () => Storage, key: string, value: unknown) => {
  try {
    storage().setItem(key, JSON.stringify(value));
  } catch {
    // Mode privat: notice hanya akan muncul lagi di kunjungan berikutnya.
  }
};
const local = () => localStorage;
const session = () => sessionStorage;

/** Nilai 0 = disembunyikan selamanya, selain itu waktu boleh tampil lagi. */
const hiddenNotices = () => read<Record<string, number>>(local, HIDDEN_KEY, {});

export function isNoticeHidden(n: Notice): boolean {
  if (n.notice_type === "emergency") {
    return read<string[]>(session, EMERGENCY_KEY, []).includes(noticeKey(n));
  }
  const until = hiddenNotices()[noticeKey(n)];
  return until === 0 || (until ?? -1) > Date.now();
}

export function hideNotice(n: Notice, forever = false) {
  if (n.notice_type === "emergency") {
    // Emergency hanya diam selama tab ini terbuka; kunjungan berikutnya muncul lagi.
    write(session, EMERGENCY_KEY, [...read<string[]>(session, EMERGENCY_KEY, []), noticeKey(n)]);
    return;
  }
  const hours = n.cooldown_hours ?? 1;
  if (!forever && hours <= 0) return;
  const now = Date.now();
  const kept = Object.entries(hiddenNotices()).filter(([, until]) => until === 0 || until > now);
  write(local, HIDDEN_KEY, {
    ...Object.fromEntries(kept),
    [noticeKey(n)]: forever ? 0 : now + hours * 3_600_000,
  });
}
