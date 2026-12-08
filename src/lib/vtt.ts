// ─── Subtitle WebVTT: diunduh & dibaca sendiri ───────────────────────────────
// Tidak bergantung pada <track> bawaan browser, yang di sebagian browser (HP,
// Safari/HLS native) baru memuat & memperbarui teks setelah buffering selesai.

export interface SubtitleCue {
  start: number; // detik
  end: number; // detik
  text: string;
}

/** "01:02:03.456", "02:03.456", atau koma sebagai pemisah milidetik. */
const parseTimestamp = (value: string): number => {
  const parts = value.trim().replace(",", ".").split(":");
  let seconds = 0;
  for (const part of parts) seconds = seconds * 60 + Number(part);
  return Number.isFinite(seconds) ? seconds : NaN;
};

/** Teks cue tanpa tag (<i>, <b>, <c.x>, <00:00:01.000>) dan entitas umum. */
const cleanText = (lines: string[]) =>
  lines
    .join("\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();

export function parseVtt(source: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const blocks = source.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n");
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex < 0) continue;
    const [startRaw, rest = ""] = lines[timingIndex].split("-->");
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(rest.trim().split(/\s+/)[0] ?? "");
    const text = cleanText(lines.slice(timingIndex + 1));
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && text) {
      cues.push({ start, end, text });
    }
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** Teks semua cue yang aktif pada waktu `time` (cue boleh bertumpuk). */
export function cueTextAt(cues: SubtitleCue[], time: number): string {
  // Safety check
  if (!cues || cues.length === 0 || !Number.isFinite(time)) return "";
  
  // Cari cue terakhir yang mulai <= time, lalu mundur untuk cue yang bertumpuk.
  let lo = 0;
  let hi = cues.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= time) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (idx < 0) return ""; // Tidak ada cue yang mulai sebelum waktu ini
  
  const active: string[] = [];
  for (let i = idx; i >= 0 && i >= idx - 10; i--) {
    if (cues[i].end > time) active.unshift(cues[i].text);
  }
  return active.join("\n");
}

const cache = new Map<string, Promise<SubtitleCue[]>>();

/** Unduh & baca sekali per URL; dipakai ulang saat ganti bahasa bolak-balik. */
export function loadVtt(url: string): Promise<SubtitleCue[]> {
  let pending = cache.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Subtitle HTTP ${res.status}`);
        return res.text();
      })
      .then(parseVtt);
    pending.catch(() => cache.delete(url));
    cache.set(url, pending);
  }
  return pending;
}
