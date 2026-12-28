// ─── Status server ───────────────────────────────────────────────────────────
// Satu request gagal belum tentu servernya mati (sumber anime bermasalah, atau
// internet pengunjung putus). Kegagalan hanya memicu pemeriksaan di sini; web baru
// ditutup setelah server berkali-kali tidak menjawab.

const PROBE_TIMEOUT_MS = 6_000;
const POLL_MS = 15_000;

let probeUrl = "";
let down = false;
/** Server pernah menjawab di kunjungan ini: mungkin hanya restart sebentar, jadi lebih sabar. */
let seenAlive = false;
let confirming = false;
let pollTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export const setProbeUrl = (url: string) => {
  probeUrl = url;
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Status dari nginx saat backend di belakangnya mati atau tidak menjawab. */
export const isGatewayError = (status: number) => status >= 502 && status <= 504;

async function request(url: string): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    // Alamat unik: cache di depan backend bisa tetap menjawab walau backend-nya mati.
    return await fetch(`${url}?_t=${Date.now()}`, { cache: "no-store", signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Jawaban apa pun dari backend, termasuk error 500, berarti servernya hidup. */
async function isServerAlive(): Promise<boolean> {
  const response = await request(probeUrl);
  return response !== null && !isGatewayError(response.status);
}

/** File milik web ini sendiri (server lain): gagal berarti internet pengunjung yang putus. */
const hasInternet = async () => navigator.onLine && (await request("/favicon.ico")) !== null;

function setDown(value: boolean) {
  if (down === value) return;
  down = value;
  clearTimeout(pollTimer);
  if (down) schedulePoll();
  listeners.forEach((notify) => notify());
}

function schedulePoll() {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    await recheckServer();
    if (down) schedulePoll();
  }, POLL_MS);
}

export function reportServerAlive() {
  seenAlive = true;
  setDown(false);
}

/** Request gagal atau terlalu lama: pastikan dulu sebelum menutup web. */
export async function reportServerTrouble() {
  if (down || confirming) return;
  confirming = true;
  try {
    const attempts = seenAlive ? 4 : 2;
    for (let i = 0; i < attempts; i++) {
      if (i > 0) await wait(seenAlive ? 4_000 : 2_000);
      if (await isServerAlive()) return reportServerAlive();
    }
    if (await hasInternet()) setDown(true);
  } finally {
    confirming = false;
  }
}

/** Dipakai layar server mati: langsung terbuka lagi begitu server menjawab. */
export async function recheckServer() {
  if (await isServerAlive()) reportServerAlive();
}

export const isServerDown = () => down;

export const subscribeServerStatus = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
