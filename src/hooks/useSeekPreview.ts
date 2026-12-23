import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { canPlayHlsNatively, isHlsUrl } from "@/lib/hls";

const FRAME_WIDTH = 240;
/** Kursor harus berhenti sebentar dulu, supaya sapuan cepat tidak mengunduh apa pun. */
const HOVER_DELAY_MS = 120;
const FRAME_TIMEOUT_MS = 10_000;

/** Jarak antar gambar: maksimal ±150 gambar per episode, paling rapat 5 detik. */
const stepFor = (duration: number) => Math.max(5, Math.ceil(duration / 150));

const wantsLessData = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Pemutar kedua yang tersembunyi: melompat ke detik yang ditunjuk lalu gambarnya
 * disalin ke canvas. Hanya satu lompatan berjalan; yang ditunggu hanya permintaan terakhir.
 */
class FrameGrabber {
  private video = document.createElement("video");
  private hls: Hls | null = null;
  private frames = new Map<number, string>();
  private wanted: number | null = null;
  private busy = false;
  private closed = false;

  constructor(
    src: string,
    private onFrame: (time: number, url: string) => void
  ) {
    this.video.crossOrigin = "anonymous";
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.preload = "metadata";
    if (isHlsUrl(src) && !canPlayHlsNatively() && Hls.isSupported()) {
      // Kualitas terendah dan buffer sekecil mungkin: cukup satu segmen per gambar.
      this.hls = new Hls({ autoStartLoad: false, startLevel: 0, maxBufferLength: 1, maxMaxBufferLength: 1, backBufferLength: 0 });
      this.hls.subtitleDisplay = false;
      this.hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
        const lowest = data.levels.reduce((low, l, i, all) => (l.bitrate < all[low].bitrate ? i : low), 0);
        if (this.hls) this.hls.currentLevel = lowest;
      });
      this.hls.on(Hls.Events.ERROR, (_e, data) => data.fatal && this.close());
      this.hls.loadSource(src);
      this.hls.attachMedia(this.video);
    } else {
      this.video.src = src;
    }
  }

  get(time: number) {
    return this.frames.get(time);
  }

  request(time: number) {
    if (this.closed || this.frames.has(time)) return;
    this.wanted = time;
    if (!this.busy) void this.run();
  }

  private async run() {
    this.busy = true;
    while (this.wanted !== null && !this.closed) {
      const time = this.wanted;
      this.wanted = null;
      try {
        await this.seek(time);
        const url = await this.capture();
        if (this.closed) {
          URL.revokeObjectURL(url);
          break;
        }
        this.frames.set(time, url);
        this.onFrame(time, url);
      } catch (error) {
        // Canvas "tainted" (sumber tanpa CORS) tidak akan pernah berhasil: berhenti mencoba.
        if (error instanceof DOMException && error.name === "SecurityError") this.close();
      } finally {
        this.hls?.stopLoad();
      }
    }
    this.busy = false;
  }

  private seek(time: number) {
    const { video } = this;
    return new Promise<void>((resolve, reject) => {
      const finish = (error?: Error) => {
        clearTimeout(timer);
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("loadedmetadata", go);
        video.removeEventListener("error", onError);
        if (error) reject(error);
        else resolve();
      };
      const onSeeked = () => finish();
      const onError = () => finish(new Error("preview unavailable"));
      const go = () => {
        video.currentTime = Math.min(time, Math.max(0, video.duration - 1));
      };
      const timer = setTimeout(() => finish(new Error("preview timeout")), FRAME_TIMEOUT_MS);
      video.addEventListener("seeked", onSeeked);
      video.addEventListener("error", onError);
      this.hls?.startLoad(time);
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) go();
      else video.addEventListener("loadedmetadata", go);
    });
  }

  private capture() {
    const { video } = this;
    if (!video.videoWidth) return Promise.reject(new Error("no frame"));
    const canvas = document.createElement("canvas");
    canvas.width = FRAME_WIDTH;
    canvas.height = Math.round((FRAME_WIDTH * video.videoHeight) / video.videoWidth);
    canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise<string>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("no frame"))), "image/jpeg", 0.7)
    );
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.hls?.destroy();
    this.hls = null;
    this.video.removeAttribute("src");
    this.video.load();
    this.frames.forEach((url) => URL.revokeObjectURL(url));
    this.frames.clear();
  }

  get unavailable() {
    return this.closed;
  }
}

/**
 * Potongan video tiap `interval` detik dari sumbernya: satu gambar (`url`, donghua) atau
 * beberapa gambar berurutan berisi `columns` × `rows` potongan (`pages`, anime).
 */
export interface Storyboard {
  url?: string;
  pages?: string[];
  rows?: number;
  interval: number;
  count: number;
  columns: number;
  width: number;
  height: number;
}

/** Potongan untuk detik ini: gambar yang memuatnya dan gaya CSS untuk menampilkannya. */
function tileAt(board: Storyboard, time: number): { url: string; style: React.CSSProperties } | null {
  const perPage = board.pages && board.rows ? board.columns * board.rows : board.count;
  const position = Math.min(board.count - 1, Math.max(0, Math.floor(time / board.interval)));
  const page = Math.floor(position / perPage);
  const url = board.pages ? board.pages[page] : board.url;
  if (!url) return null;
  // Gambar terakhir bisa lebih pendek karena isinya tidak penuh.
  const rows = Math.ceil(Math.min(perPage, board.count - page * perPage) / board.columns);
  const index = position % perPage;
  const at = (position: number, total: number) => (total > 1 ? (position / (total - 1)) * 100 : 0);
  return {
    url,
    style: {
      aspectRatio: `${board.width} / ${board.height}`,
      backgroundImage: `url("${url}")`,
      backgroundSize: `${board.columns * 100}% ${rows * 100}%`,
      backgroundPosition: `${at(index % board.columns, board.columns)}% ${at(Math.floor(index / board.columns), rows)}%`,
    },
  };
}

export interface SeekPreview {
  /** Potongan storyboard; dipakai menggantikan `image` bila ada. */
  tile: React.CSSProperties | null;
  /** Gambar untuk posisi yang ditunjuk; null selama masih dimuat. */
  image: string | null;
  /** false = sumber ini tidak bisa dibuatkan gambar, cukup tampilkan waktunya. */
  available: boolean;
}

/**
 * Gambar pratinjau untuk detik yang ditunjuk kursor (null = tidak menunjuk).
 * Pemutar tersembunyinya baru dibuat saat pertama kali dipakai.
 */
export function useSeekPreview(
  src: string,
  time: number | null,
  duration: number,
  storyboard?: Storyboard | null
): SeekPreview {
  const grabber = useRef<FrameGrabber | null>(null);
  const [, setLatest] = useState(0);
  const [supported] = useState(() => !wantsLessData());

  useEffect(
    () => () => {
      grabber.current?.close();
      grabber.current = null;
    },
    [src]
  );

  // Gambar storyboard diunduh saat pertama kali ditunjuk. Bila gagal dimuat, kembali
  // ke pemutar tersembunyi.
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const tile = supported && storyboard && time !== null ? tileAt(storyboard, time) : null;
  const tileUrl = tile?.url;
  const tileState = tileUrl ? loaded[tileUrl] : undefined;
  const boardFailed = Object.values(loaded).includes(false);
  const useBoard = supported && Boolean(storyboard?.url || storyboard?.pages?.length) && !boardFailed;
  useEffect(() => {
    if (!tileUrl || tileState !== undefined) return;
    const image = new Image();
    image.onload = () => setLoaded((old) => ({ ...old, [tileUrl]: true }));
    image.onerror = () => setLoaded((old) => ({ ...old, [tileUrl]: false }));
    image.src = tileUrl;
    return () => {
      image.onload = image.onerror = null;
    };
  }, [tileUrl, tileState]);

  const step = stepFor(duration);
  const slot = supported && !useBoard && time !== null && duration > 0 ? Math.floor(time / step) * step : null;

  useEffect(() => {
    if (slot === null) return;
    const timer = setTimeout(() => {
      grabber.current ??= new FrameGrabber(src, () => setLatest((n) => n + 1));
      grabber.current.request(slot);
    }, HOVER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [slot, src]);

  return {
    tile: useBoard && tile && tileState ? tile.style : null,
    image: slot === null ? null : grabber.current?.get(slot) ?? null,
    available: supported && (useBoard || !grabber.current?.unavailable),
  };
}
