import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { m as motion, AnimatePresence } from "framer-motion";
import Hls from "hls.js";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  Download,
  Wifi,
  WifiOff,
  SkipBack,
  SkipForward,
  PictureInPicture,
  PictureInPicture2,
  X,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  AlertTriangle,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  SlidersHorizontal,
  RotateCcw,
  RotateCw,
  Lock,
  ListVideo,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTouchScreen } from "@/hooks/useTouchScreen";
import PlayerLock from "@/components/PlayerLock";
import PlayerPoster from "@/components/PlayerPoster";
import { useSeekPreview, type Storyboard } from "@/hooks/useSeekPreview";
import { canPlayHlsNatively, isHlsUrl } from "@/lib/hls";
import { cueTextAt, cuesToVtt, loadVtt, type SubtitleCue } from "@/lib/vtt";

export interface VideoSubtitle {
  url: string;
  lang: string;
  label?: string;
}

interface VideoPlayerProps {
  src: string;
  /** Sumber untuk gambar pratinjau di progress bar (kualitas terendah); default `src`. */
  previewSrc?: string;
  /** Gambar pratinjau siap pakai dari sumbernya; menggantikan `previewSrc`. */
  storyboard?: Storyboard | null;
  title?: string;
  /** Poster tegak; dipakai bila `thumbnail` tidak ada. */
  poster?: string;
  /** Cuplikan episode mendatar (16:9). */
  thumbnail?: string | null;
  className?: string;
  /** Track subtitle WebVTT yang ditawarkan di menu setting. */
  subtitles?: VideoSubtitle[];
  /** Label kualitas yang tersedia (mis. "auto", "1080p"); dipilih lewat menu setting. */
  qualities?: string[];
  quality?: string;
  onQualityChange?: (quality: string) => void;
  /** Lanjutkan dari detik ini (riwayat tonton). Di-seek sekali per mount. */
  startTime?: number;
  /** Dipanggil tiap timeupdate dengan posisi & durasi (detik). */
  onProgress?: (currentTime: number, duration: number) => void;
  onError?: () => void;
  onEnded?: () => void;
  /** Tombol "Episode" & "Berikutnya" di layar penuh HP; tanpa ini tombolnya tidak tampil. */
  onShowEpisodes?: () => void;
  onNextEpisode?: () => void;
  maxRetries?: number;
}

const SUBTITLE_PREF_KEY = "aniwan.subtitleLang";
const SUBTITLE_OFF = "off";
const SUBTITLE_SETTINGS_KEY = "aniwan.subtitleSettings";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

// Subtitle settings - Font size sekarang pakai slider (0.5 - 2.0)
const SUBTITLE_BG_OPACITY = [
  { label: "Transparan", value: 0 },
  { label: "Sedikit", value: 0.3 },
  { label: "Sedang", value: 0.6 },
  { label: "Penuh", value: 0.9 },
];

interface SubtitleSettings {
  fontSize: number; // 0.5 - 2.0 (slider)
  bgOpacity: number; // 0-1
  position: "bottom" | "top";
  /** Jarak teks dari tepi bawah/atas video, % tinggi player (0 - 20). */
  margin: number;
  /** Ruang di dalam latar teks, dalam em (0 - 1). */
  padding: number;
  /** Versi skema; dipakai untuk memperbarui nilai bawaan lama. */
  v?: number;
}

const SUBTITLE_SETTINGS_VERSION = 2;

const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  fontSize: 1,
  bgOpacity: 0,
  position: "bottom",
  // Saat kontrol tersembunyi: ±8% tinggi video dari bawah, seperti situs streaming umumnya.
  margin: 8,
  padding: 0.3,
  v: SUBTITLE_SETTINGS_VERSION,
};

/** Pengaturan tersimpan versi lama belum punya margin/padding. */
const loadSubtitleSettings = (): SubtitleSettings => {
  try {
    const stored = localStorage.getItem(SUBTITLE_SETTINGS_KEY);
    if (!stored) return DEFAULT_SUBTITLE_SETTINGS;
    const parsed = JSON.parse(stored) as Partial<SubtitleSettings>;
    // Versi 1 menyimpan jarak bawaan lama (5%), yang terlalu rendah: pakai bawaan baru.
    if ((parsed.v ?? 1) < SUBTITLE_SETTINGS_VERSION && (parsed.margin === undefined || parsed.margin === 5)) {
      delete parsed.margin;
    }
    return { ...DEFAULT_SUBTITLE_SETTINGS, ...parsed, v: SUBTITLE_SETTINGS_VERSION };
  } catch {
    return DEFAULT_SUBTITLE_SETTINGS;
  }
};

/**
 * Ukuran font dasar mengikuti tinggi player (± seperti Netflix/YouTube): kecil di
 * player HP, besar di layar penuh desktop. Lalu dikali slider "Ukuran Teks".
 */
const subtitleBasePx = (playerHeight: number) => Math.min(36, Math.max(13, playerHeight * 0.042));

/** Slider berlabel untuk sub-menu gaya subtitle. */
const SliderRow = ({
  label,
  valueLabel,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) => (
  <div className="px-4 py-2.5">
    <div className="mb-2 flex items-center justify-between">
      <span className="text-sm text-white">{label}</span>
      <span className="text-xs tabular-nums text-white/60">{valueLabel}</span>
    </div>
    <Slider value={[value]} onValueChange={(v) => onChange(v[0])} min={min} max={max} step={step} className="cursor-pointer" />
  </div>
);

/** Pilihan kecil berjajar (chip) untuk opsi pendek. */
const ChipRow = <T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) => (
  <div className="px-4 py-2.5">
    <p className="mb-2 text-sm text-white">{label}</p>
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs transition-colors",
            o.value === value ? "border-white bg-white text-black" : "border-white/25 text-white hover:bg-white/10"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  </div>
);

/** Jarak menu setting dari bawah player (px) = tepat di atas bar kontrol. */
const SETTINGS_BOTTOM = 72;
const SETTINGS_BOTTOM_FULLSCREEN = 96;

type SettingsPage = "main" | "quality" | "subtitle" | "speed" | "subtitleStyle";

/** Baris menu utama: ikon, nama, nilai saat ini, panah (seperti YouTube). */
const MenuRow = ({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-white hover:bg-white/10 transition-colors"
  >
    <Icon className="h-4 w-4 shrink-0" />
    <span className="flex-1 text-left">{label}</span>
    <span className="text-white/60">{value}</span>
    <ChevronRight className="h-4 w-4 text-white/60" />
  </button>
);

/** Satu pilihan di sub-menu, dengan tanda centang untuk yang aktif. */
const OptionRow = ({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="flex w-full items-center gap-3 px-4 py-2 text-sm text-white hover:bg-white/10 transition-colors"
  >
    <Check className={cn("h-4 w-4 shrink-0", active ? "opacity-100" : "opacity-0")} />
    <span className="flex-1 text-left">{label}</span>
  </button>
);

const qualityLabel = (q?: string) => (!q || q === "auto" ? "Otomatis" : q);
const speedLabel = (s: number) => (s === 1 ? "Normal" : `${s}x`);

/**
 * Menu setting player ala YouTube: daftar utama → sub-menu (Kualitas, Subtitle,
 * Kecepatan) di tempat yang sama, dengan tombol kembali.
 */
const SettingsPanel = ({
  playbackSpeed,
  onSpeedChange,
  qualities,
  quality,
  onQualityChange,
  subtitles,
  activeSubtitleLang,
  onSubtitleChange,
  subtitleSettings,
  onSubtitleSettingsChange,
  onPageChange,
  initialPage = "main",
}: {
  playbackSpeed: number;
  onSpeedChange: (speed: number) => void;
  qualities: string[];
  quality?: string;
  onQualityChange: (quality: string) => void;
  subtitles: VideoSubtitle[];
  activeSubtitleLang: string;
  onSubtitleChange: (lang: string) => void;
  subtitleSettings: SubtitleSettings;
  onSubtitleSettingsChange: (settings: Partial<SubtitleSettings>) => void;
  /** Dipakai player untuk menampilkan contoh subtitle saat gaya diatur. */
  onPageChange?: (page: SettingsPage) => void;
  initialPage?: SettingsPage;
}) => {
  const [page, setPageState] = useState<SettingsPage>(initialPage);
  const setPage = (next: SettingsPage) => {
    setPageState(next);
    onPageChange?.(next);
  };
  const subtitleLabel =
    activeSubtitleLang === SUBTITLE_OFF
      ? "Mati"
      : subtitles.find((s) => s.lang === activeSubtitleLang)?.label || activeSubtitleLang;

  if (page !== "main") {
    const title = { 
      quality: "Kualitas", 
      subtitle: "Subtitle", 
      speed: "Kecepatan",
      subtitleStyle: "Gaya Subtitle",
    }[page];
    return (
      <div className="py-1">
        <button
          onClick={() => setPage("main")}
          className="flex w-full items-center gap-2 border-b border-white/10 px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10"
        >
          <ChevronLeft className="h-4 w-4" /> {title}
        </button>
        <div className="py-1">
          {page === "quality" &&
            qualities.map((q) => (
              <OptionRow key={q} active={q === quality} label={qualityLabel(q)} onClick={() => onQualityChange(q)} />
            ))}
          {page === "subtitle" && (
            <>
              <OptionRow
                active={activeSubtitleLang === SUBTITLE_OFF}
                label="Mati"
                onClick={() => onSubtitleChange(SUBTITLE_OFF)}
              />
              {subtitles.map((s) => (
                <OptionRow
                  key={s.url}
                  active={s.lang === activeSubtitleLang}
                  label={s.label || s.lang}
                  onClick={() => onSubtitleChange(s.lang)}
                />
              ))}
              <div className="my-1 border-t border-white/10" />
              <MenuRow
                icon={Settings}
                label="Gaya & posisi"
                value={`${Math.round(subtitleSettings.fontSize * 100)}%`}
                onClick={() => setPage("subtitleStyle")}
              />
            </>
          )}
          {page === "subtitleStyle" && (
            <>
              <SliderRow
                label="Ukuran Teks"
                valueLabel={`${Math.round(subtitleSettings.fontSize * 100)}%`}
                value={subtitleSettings.fontSize}
                min={0.5}
                max={2}
                step={0.1}
                onChange={(v) => onSubtitleSettingsChange({ fontSize: v })}
              />
              <ChipRow
                label="Posisi"
                value={subtitleSettings.position}
                options={[
                  { label: "Bawah", value: "bottom" },
                  { label: "Atas", value: "top" },
                ]}
                onChange={(v) => onSubtitleSettingsChange({ position: v })}
              />
              <SliderRow
                label="Jarak dari tepi"
                valueLabel={`${Math.round(subtitleSettings.margin)}%`}
                value={subtitleSettings.margin}
                min={0}
                max={20}
                step={1}
                onChange={(v) => onSubtitleSettingsChange({ margin: v })}
              />
              <ChipRow
                label="Latar belakang"
                value={subtitleSettings.bgOpacity}
                options={SUBTITLE_BG_OPACITY}
                onChange={(v) => onSubtitleSettingsChange({ bgOpacity: v })}
              />
              <SliderRow
                label="Padding latar"
                valueLabel={`${Math.round(subtitleSettings.padding * 100)}%`}
                value={subtitleSettings.padding}
                min={0}
                max={1}
                step={0.05}
                onChange={(v) => onSubtitleSettingsChange({ padding: v })}
              />
              <button
                onClick={() => onSubtitleSettingsChange(DEFAULT_SUBTITLE_SETTINGS)}
                className="mx-4 mb-2 mt-1 w-[calc(100%-2rem)] rounded-md border border-white/20 py-1.5 text-xs text-white/80 hover:bg-white/10"
              >
                Atur ulang ke bawaan
              </button>
            </>
          )}
          {page === "speed" &&
            SPEEDS.map((speed) => (
              <OptionRow
                key={speed}
                active={playbackSpeed === speed}
                label={speedLabel(speed)}
                onClick={() => onSpeedChange(speed)}
              />
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="py-1">
      {qualities.length > 1 && (
        <MenuRow icon={SlidersHorizontal} label="Kualitas" value={qualityLabel(quality)} onClick={() => setPage("quality")} />
      )}
      {subtitles.length > 0 && (
        <MenuRow icon={Captions} label="Subtitle" value={subtitleLabel} onClick={() => setPage("subtitle")} />
      )}
      <MenuRow icon={Gauge} label="Kecepatan" value={speedLabel(playbackSpeed)} onClick={() => setPage("speed")} />
    </div>
  );
};

/** Tombol ikon kontrol di HP. */
const TouchButton = ({
  icon: Icon,
  label,
  onClick,
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  "data-settings-menu"?: boolean;
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white active:bg-white/20"
    {...rest}
  >
    <Icon className="h-5 w-5" />
  </button>
);

const VideoPlayer = ({
  src,
  previewSrc = src,
  storyboard,
  title,
  poster,
  thumbnail,
  className,
  subtitles = [],
  qualities = [],
  quality,
  onQualityChange,
  startTime,
  onProgress,
  onError,
  onEnded,
  onShowEpisodes,
  onNextEpisode,
  maxRetries = 3
}: VideoPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  // true selama progress bar digeser: kontrol tidak boleh disembunyikan.
  const scrubbingRef = useRef(false);
  const isOrientationLockedRef = useRef(false);
  const resetControlsTimerRef = useRef<() => void>(() => undefined);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  /** Posisi tonton yang dipulihkan setelah `src` berganti (ganti kualitas). */
  const pendingResumeRef = useRef<{ time: number; play: boolean } | null>(null);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const resumedRef = useRef(false);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPoster, setShowPoster] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [buffered, setBuffered] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [networkStatus, setNetworkStatus] = useState<'online' | 'offline'>('online');
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [volumeSliderOpen, setVolumeSliderOpen] = useState(false);
  const [isOrientationLocked, setIsOrientationLocked] = useState(false);
  isOrientationLockedRef.current = isOrientationLocked;
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  
  // Kontrol ala HP: layar sempit, atau layar sentuh selebar apa pun (HP landscape).
  const isNarrow = useIsMobile();
  const isTouch = useTouchScreen();
  const isMobile = isNarrow || isTouch;
  const [isLocked, setIsLocked] = useState(false);
  const [settingsPage, setSettingsPage] = useState<SettingsPage>("main");
  const openSettings = (page: SettingsPage) => {
    setSettingsPage(page);
    setSettingsMenuOpen(true);
  };
  // Di HP selain layar penuh, menu setting tampil sebagai panel dari bawah layar.
  const settingsAsSheet = isMobile && !isFullscreen;

  // ─── Subtitle: dirender sendiri seperti di aplikasi (posisi & gaya terkontrol) ──
  const [subtitleLang, setSubtitleLang] = useState<string>(() => {
    try {
      return localStorage.getItem(SUBTITLE_PREF_KEY) || "";
    } catch {
      return "";
    }
  });
  
  const [subtitleSettings, setSubtitleSettings] = useState<SubtitleSettings>(loadSubtitleSettings);
  // Contoh teks saat sub-menu "Gaya Subtitle" terbuka, agar perubahan langsung terlihat.
  const [subtitlePreview, setSubtitlePreview] = useState(false);
  // Ukuran player & bar kontrol: ukuran dan jarak subtitle dihitung dari sini,
  // jadi pas di player kecil (HP), player halaman (desktop), maupun layar penuh.
  const [playerHeight, setPlayerHeight] = useState(0);
  const [controlsHeight, setControlsHeight] = useState(0);
  const controlsObserverRef = useRef<ResizeObserver | null>(null);
  const controlsRef = useCallback((el: HTMLDivElement | null) => {
    controlsObserverRef.current?.disconnect();
    if (!el) return;
    const ro = new ResizeObserver(() => setControlsHeight(el.offsetHeight));
    ro.observe(el);
    controlsObserverRef.current = ro;
  }, []);
  // Menu ditutup → sub-menu kembali ke awal, contoh subtitle ikut hilang.
  useEffect(() => {
    if (!settingsMenuOpen) setSubtitlePreview(false);
  }, [settingsMenuOpen]);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      // Dibatasi lebarnya: layar penuh saat HP tegak sangat tinggi, tetapi gambarnya tetap 16:9.
      setPlayerHeight(Math.min(el.clientHeight, (el.clientWidth * 9) / 16))
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  
  const [cueText, setCueText] = useState("");
  // Pilihan user bila tersedia; bila belum pernah memilih → track pertama (Indonesia didahulukan oleh induk).
  const activeSubtitle =
    subtitleLang === SUBTITLE_OFF
      ? null
      : subtitles.find((s) => s.lang === subtitleLang) ?? subtitles[0] ?? null;
  const activeSubtitleUrl = activeSubtitle?.url ?? null;

  // ─── Subtitle di pemutar bawaan iPhone ───────────────────────────────────────
  // iPhone tidak mendukung fullscreen elemen: tombol fullscreen membuka pemutar
  // bawaan iOS, yang hanya menampilkan text track milik <video>. Cue yang sama
  // dijadikan <track> (file blob, satu origin → aman dengan crossOrigin) dan hanya
  // ditampilkan selama pemutar bawaan terbuka; di luar itu subtitle tetap digambar sendiri.
  const [trackCues, setTrackCues] = useState<SubtitleCue[] | null>(null);
  const [iosTrackUrl, setIosTrackUrl] = useState<string | null>(null);
  const iosTrackRef = useRef<HTMLTrackElement>(null);
  const nativeFullscreenRef = useRef(false);

  useEffect(() => {
    if (!trackCues?.length) {
      setIosTrackUrl(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([cuesToVtt(trackCues)], { type: "text/vtt" }));
    setIosTrackUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [trackCues]);

  const syncIosTrackMode = useCallback(() => {
    const track = iosTrackRef.current?.track;
    if (track) track.mode = nativeFullscreenRef.current ? "showing" : "hidden";
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onBegin = () => {
      nativeFullscreenRef.current = true;
      syncIosTrackMode();
    };
    const onEnd = () => {
      nativeFullscreenRef.current = false;
      syncIosTrackMode();
    };
    video.addEventListener("webkitbeginfullscreen", onBegin);
    video.addEventListener("webkitendfullscreen", onEnd);
    return () => {
      video.removeEventListener("webkitbeginfullscreen", onBegin);
      video.removeEventListener("webkitendfullscreen", onEnd);
    };
  }, [syncIosTrackMode]);

  // Track baru (ganti bahasa / episode): atur mode sesuai status fullscreen saat ini.
  useEffect(() => {
    const el = iosTrackRef.current;
    if (!el) return;
    syncIosTrackMode();
    el.addEventListener("load", syncIosTrackMode);
    return () => el.removeEventListener("load", syncIosTrackMode);
  }, [iosTrackUrl, syncIosTrackMode]);

  useEffect(() => {
    const video = videoRef.current;
    setCueText("");
    setTrackCues(null);
    if (!video) return;

    // Track bawaan (mis. dari hls.js) dimatikan agar browser tidak ikut merender.
    // Kecuali track milik kita untuk pemutar bawaan iPhone (diatur efek terpisah).
    const disableNativeTracks = () => {
      const own = iosTrackRef.current?.track;
      for (const t of Array.from(video.textTracks)) if (t !== own) t.mode = "disabled";
    };
    disableNativeTracks();
    video.textTracks.addEventListener?.("addtrack", disableNativeTracks);
    if (!activeSubtitleUrl) {
      return () => video.textTracks.removeEventListener?.("addtrack", disableNativeTracks);
    }

    let cues: SubtitleCue[] = [];
    let lastText = "";
    let frame = 0;
    let cancelled = false;

    const update = () => {
      const text = cueTextAt(cues, video.currentTime);
      if (text !== lastText) {
        lastText = text;
        setCueText(text);
      }
    };
    // Selama diputar, dicocokkan tiap frame (lebih presisi dari timeupdate ~250 ms).
    const loop = () => {
      update();
      frame = requestAnimationFrame(loop);
    };
    const startLoop = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };
    const stopLoop = () => {
      cancelAnimationFrame(frame);
      update();
    };
    const events: [string, () => void][] = [
      ["playing", startLoop],
      ["pause", stopLoop],
      ["seeking", update],
      ["seeked", update],
      ["timeupdate", update],
      ["loadedmetadata", update],
    ];
    events.forEach(([name, fn]) => video.addEventListener(name, fn));

    loadVtt(activeSubtitleUrl)
      .then((parsed) => {
        if (cancelled) return;
        cues = parsed;
        setTrackCues(parsed);
        update();
        if (!video.paused) startLoop();
      })
      .catch(() => {
        console.error("[Subtitle] Gagal memuat subtitle");
        // Fallback: coba load ulang subtitle dari video.textTracks (native)
        const tryNativeTrack = () => {
          for (const track of Array.from(video.textTracks)) {
            if (track.kind === "subtitles" || track.kind === "captions") {
              track.mode = "hidden"; // hidden = loaded tapi tidak ditampilkan browser
              const nativeCues = Array.from(track.cues || []) as any[];
              if (nativeCues.length > 0) {
                cues = nativeCues
                  .map((c: any) => ({ start: c.startTime, end: c.endTime, text: String(c.text ?? "") }))
                  .sort((x, y) => x.start - y.start);
                setTrackCues(cues);
                update();
                if (!video.paused) startLoop();
                return true;
              }
            }
          }
          return false;
        };
        
        // Coba langsung, atau tunggu track dimuat
        if (!tryNativeTrack()) {
          const onTrackLoad = () => {
            if (tryNativeTrack()) {
              video.textTracks.removeEventListener?.("change", onTrackLoad);
            }
          };
          video.textTracks.addEventListener?.("change", onTrackLoad);
        }
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      events.forEach(([name, fn]) => video.removeEventListener(name, fn));
      video.textTracks.removeEventListener?.("addtrack", disableNativeTracks);
    };
  }, [activeSubtitleUrl]);

  // Pulihkan posisi & status putar setelah sumber berganti (ganti kualitas).
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onLoadedMetadata = () => {
      const pending = pendingResumeRef.current;
      if (!pending) return;
      pendingResumeRef.current = null;
      video.currentTime = pending.time;
      if (pending.play) video.play().catch(() => undefined);
    };
    video.addEventListener("loadedmetadata", onLoadedMetadata);
    return () => video.removeEventListener("loadedmetadata", onLoadedMetadata);
  }, []);

  // Lanjutkan dari riwayat tonton (seperti app: seek ke lastPosition bila > 0).
  // Tidak dilanjutkan bila posisi tinggal <10 detik dari akhir (agar tidak langsung pindah episode).
  useEffect(() => {
    const video = videoRef.current;
    if (!video || resumedRef.current || !startTime || startTime <= 0) return;
    const apply = () => {
      if (resumedRef.current) return;
      resumedRef.current = true;
      const d = video.duration;
      if (!Number.isFinite(d) || startTime < d - 10) video.currentTime = startTime;
    };
    if (video.readyState >= 1) {
      apply();
      return;
    }
    video.addEventListener("loadedmetadata", apply);
    return () => video.removeEventListener("loadedmetadata", apply);
  }, [startTime]);

  // HLS (.m3u8) diputar lewat hls.js kecuali browser mendukungnya secara native.
  const useHlsJs = isHlsUrl(src) && !canPlayHlsNatively() && Hls.isSupported();

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !useHlsJs) return;

    setIsLoading(true);
    setError(null);
    const hls = new Hls({ enableWorker: true });
    // Subtitle bawaan manifest tidak ditampilkan; subtitle dirender sendiri.
    hls.subtitleDisplay = false;
    let recovered = 0;
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      // Coba pulih dua kali sebelum menyerah.
      if (recovered < 2 && data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        recovered++;
        hls.startLoad();
        return;
      }
      if (recovered < 2 && data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        recovered++;
        hls.recoverMediaError();
        return;
      }
      setError("Gagal memuat video. Coba server lain.");
      setIsLoading(false);
      onError?.();
    });
    hls.loadSource(src);
    hls.attachMedia(video);
    return () => hls.destroy();
  }, [src, useHlsJs, onError]);

  // Monitor network status
  useEffect(() => {
    const handleOnline = () => setNetworkStatus('online');
    const handleOffline = () => setNetworkStatus('offline');
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    setNetworkStatus(navigator.onLine ? 'online' : 'offline');
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Format time for display
  const formatTime = (time: number) => {
    if (isNaN(time)) return "00:00";
    const hours = Math.floor(time / 3600);
    const minutes = Math.floor((time % 3600) / 60);
    const seconds = Math.floor(time % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds
        .toString()
        .padStart(2, "0")}`;
    }
    
    return `${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  };

  // Handle play/pause
  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
    resetControlsTimerRef.current();
  }, [isPlaying]);

  // Handle volume change
  const handleVolumeChange = useCallback((newVolume: number[]) => {
    const vol = newVolume[0];
    if (!videoRef.current) return;
    
    videoRef.current.volume = vol;
    setVolume(vol);
    setIsMuted(vol === 0);
  }, []);

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    
    if (isMuted) {
      videoRef.current.volume = volume;
      setIsMuted(false);
    } else {
      videoRef.current.volume = 0;
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  // Handle seek
  const handleSeek = useCallback((newTime: number[]) => {
    if (!videoRef.current) return;
    
    const time = newTime[0];
    videoRef.current.currentTime = time;
    setCurrentTime(time);
  }, []);

  // Skip forward/backward
  const skip = useCallback((seconds: number, showUi = true) => {
    if (!videoRef.current) return;
    
    videoRef.current.currentTime += seconds;
    setCurrentTime(videoRef.current.currentTime);
    // Lewat ref: versi terbaru (yang tahu video sedang diputar) agar kontrol bisa auto-hide.
    if (showUi) resetControlsTimerRef.current();
  }, []);

  // ── Layar penuh + otomatis landscape di HP ──────────────────────────────────
  // Kunci orientasi dicoba di semua perangkat (desktop menolaknya tanpa efek).
  // Tidak memakai isMobile: setelah HP diputar lebarnya bisa >= 768px.
  const lockOrientation = useCallback(async () => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: "landscape") => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock("landscape");
        setIsOrientationLocked(true);
      }
    } catch {
      // Tidak didukung (desktop, iOS, atau browser dalam aplikasi): biarkan.
    }
  }, []);

  const unlockOrientation = useCallback(() => {
    try {
      screen.orientation?.unlock?.();
    } catch {
      // Tidak didukung: diabaikan.
    }
    setIsOrientationLocked(false);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    if (!container) return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (!(doc.fullscreenElement || doc.webkitFullscreenElement)) {
      try {
        if (container.requestFullscreen) {
          await container.requestFullscreen({ navigationUI: "hide" });
        } else if (container.webkitRequestFullscreen) {
          await container.webkitRequestFullscreen();
        } else {
          // iPhone: fullscreen elemen tidak didukung → pemutar bawaan iOS
          // (otomatis mengikuti posisi HP / landscape).
          const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
          video?.webkitEnterFullscreen?.();
          return;
        }
        // Langsung landscape (harus setelah fullscreen aktif).
        await lockOrientation();
      } catch {
        // Diabaikan: fullscreen ditolak browser.
      }
    } else {
      unlockOrientation();
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else await doc.webkitExitFullscreen?.();
      } catch {
        // Diabaikan.
      }
    }
  }, [lockOrientation, unlockOrientation]);

  // Toggle theater mode
  const toggleTheaterMode = useCallback(() => {
    setIsTheaterMode(!isTheaterMode);
  }, [isTheaterMode]);

  // Toggle mini player
  const toggleMiniPlayer = useCallback(async () => {
    if (!videoRef.current) return;
    
    try {
      if (!isMiniPlayer) {
        await videoRef.current.requestPictureInPicture();
        setIsMiniPlayer(true);
      } else {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          setIsMiniPlayer(false);
        }
      }
    } catch {
      // Diabaikan: fitur browser opsional (orientasi/fullscreen/PiP) tidak tersedia.
    }
  }, [isMiniPlayer]);

  // Handle playback speed change
  const handleSpeedChange = useCallback((speed: number) => {
    if (!videoRef.current) return;
    
    videoRef.current.playbackRate = speed;
    setPlaybackSpeed(speed);
    setSettingsMenuOpen(false);
  }, []);

  // Ganti kualitas: induk mengganti `src`; posisi tonton dipulihkan oleh effect di bawah.
  const handleQualityChange = useCallback((newQuality: string) => {
    const video = videoRef.current;
    if (video) {
      pendingResumeRef.current = { time: video.currentTime, play: !video.paused };
    }
    onQualityChange?.(newQuality);
    setSettingsMenuOpen(false);
  }, [onQualityChange]);

  const handleSubtitleChange = useCallback((lang: string) => {
    setSubtitleLang(lang);
    try {
      localStorage.setItem(SUBTITLE_PREF_KEY, lang);
    } catch {
      // localStorage tidak tersedia (mode privat): pilihan cukup berlaku di sesi ini.
    }
    setSettingsMenuOpen(false);
  }, []);

  const handleSubtitleSettingsChange = useCallback((newSettings: Partial<SubtitleSettings>) => {
    setSubtitleSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      try {
        localStorage.setItem(SUBTITLE_SETTINGS_KEY, JSON.stringify(updated));
      } catch {
        // localStorage tidak tersedia
      }
      return updated;
    });
  }, []);

  // Reset controls timer
  const resetControlsTimer = useCallback(() => {
    setLastActivity(Date.now());
    setShowControls(true);
    
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    
    // Seperti YouTube: kontrol tidak disembunyikan selama menu setting terbuka.
    if (isPlaying && !settingsMenuOpen) {
      controlsTimeoutRef.current = setTimeout(() => {
        if (!scrubbingRef.current) setShowControls(false);
      }, 3000);
    }
  }, [isPlaying, settingsMenuOpen]);
  resetControlsTimerRef.current = resetControlsTimer;

  // ── Geser progress bar (mouse & sentuh) ──────────────────────────────────────
  // Selama digeser hanya tampilan yang diperbarui (mulus, tanpa menunggu buffer);
  // video baru di-seek saat dilepas.
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [hoverScrub, setHoverScrub] = useState<{ ratio: number } | null>(null);
  const isScrubbing = scrubTime !== null;
  scrubbingRef.current = isScrubbing;
  const displayTime = scrubTime ?? currentTime;
  const playedPercent = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;
  const labelRatio = isScrubbing ? playedPercent / 100 : hoverScrub?.ratio ?? 0;
  // Pratinjau gambar hanya untuk mouse; di layar sentuh cukup label waktunya (hemat data).
  const scrubWithMouseRef = useRef(false);
  const previewWanted = duration > 0 && (hoverScrub !== null || (isScrubbing && scrubWithMouseRef.current));
  const preview = useSeekPreview(previewSrc, previewWanted ? labelRatio * duration : null, duration, storyboard);
  const showPreview = previewWanted && preview.available;
  // Label tidak terpotong di tepi kiri/kanan.
  const scrubLabelEdge = showPreview ? 84 : 24;
  const scrubLabelLeft = `clamp(${scrubLabelEdge}px, ${labelRatio * 100}%, calc(100% - ${scrubLabelEdge}px))`;

  const ratioFromPointer = (clientX: number) => {
    const rect = progressBarRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const handleScrubStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!duration || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubWithMouseRef.current = e.pointerType === "mouse";
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    setHoverScrub(null);
    setScrubTime(ratioFromPointer(e.clientX) * duration);
  };

  const handleScrubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    const ratio = ratioFromPointer(e.clientX);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      setScrubTime(ratio * duration);
    } else if (e.pointerType === "mouse") {
      setHoverScrub({ ratio });
    }
  };

  const handleScrubEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const time = ratioFromPointer(e.clientX) * duration;
    setScrubTime(null);
    if (e.pointerType === "mouse") setHoverScrub({ ratio: duration ? time / duration : 0 });
    handleSeek([time]);
    resetControlsTimer();
  };

  const handleScrubCancel = () => {
    setScrubTime(null);
    setHoverScrub(null);
    resetControlsTimer();
  };

  // Menu dibuka / status putar berubah → kontrol tetap tampil; ditutup → timer auto-hide berjalan lagi.
  useEffect(() => {
    resetControlsTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsMenuOpen, isPlaying]);

  // Hanya mouse sungguhan. Browser HP juga mengirim gerakan mouse palsu tepat sebelum
  // tap; bila ikut dihitung, kontrol muncul lalu langsung disembunyikan oleh tap-nya.
  const handleMouseMove = useCallback((e: PointerEvent) => {
    if (e.pointerType === "mouse") resetControlsTimer();
  }, [resetControlsTimer]);

  // Handle video click for play/pause
  // HP (ala YouTube): tap = tampil/sembunyikan kontrol; tap dua kali di sisi kiri/kanan
  // = mundur/maju 10 detik, dan tiap tap lanjutan menambah 10 detik lagi tanpa
  // memunculkan kontrol. Desktop: klik = play/pause.
  const tapRef = useRef({
    side: "left" as "left" | "right",
    /** Menunggu: tap tunggal, atau tap pertama dari tap dua kali. */
    single: null as ReturnType<typeof setTimeout> | null,
    /** Selama belum lewat, tap berikutnya dihitung lompatan. */
    seekUntil: 0,
    pendingSeconds: 0,
    commit: null as ReturnType<typeof setTimeout> | null,
  });
  const [seekFlash, setSeekFlash] = useState<{ side: "left" | "right"; seconds: number } | null>(null);
  const toggleControlsRef = useRef<() => void>(() => undefined);
  toggleControlsRef.current = () => {
    if (showControls && isPlaying) {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      setShowControls(false);
    } else {
      resetControlsTimer();
    }
  };
  const handleVideoClick = useCallback((e: React.MouseEvent<HTMLVideoElement>) => {
    e.stopPropagation();
    const byTouch = isMobile || (e.nativeEvent as PointerEvent).pointerType === "touch";
    if (!byTouch) {
      togglePlay();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const side = e.clientX - rect.left < rect.width / 2 ? "left" : "right";
    const tap = tapRef.current;
    const now = Date.now();
    const seeking = now < tap.seekUntil;
    if (!seeking && !(tap.single && tap.side === side)) {
      // Tap pertama: ditunda sebentar, siapa tahu disusul tap kedua.
      if (tap.single) clearTimeout(tap.single);
      tap.side = side;
      tap.single = setTimeout(() => {
        tap.single = null;
        toggleControlsRef.current();
      }, 280);
      return;
    }
    if (tap.single) clearTimeout(tap.single);
    tap.single = null;
    tap.side = side;
    tap.seekUntil = now + 800;
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(false);
    setSeekFlash((prev) => ({ side, seconds: seeking && prev?.side === side ? prev.seconds + 10 : 10 }));
    // Tap beruntun digabung menjadi satu lompatan, supaya buffer tidak dimuat ulang tiap tap.
    tap.pendingSeconds += side === "left" ? -10 : 10;
    if (tap.commit) clearTimeout(tap.commit);
    tap.commit = setTimeout(() => {
      tap.commit = null;
      skip(tap.pendingSeconds, false);
      tap.pendingSeconds = 0;
    }, 300);
  }, [isMobile, togglePlay, skip]);

  useEffect(() => {
    const tap = tapRef.current;
    return () => {
      if (tap.single) clearTimeout(tap.single);
      if (tap.commit) clearTimeout(tap.commit);
    };
  }, []);

  useEffect(() => {
    if (!seekFlash) return;
    const t = setTimeout(() => setSeekFlash(null), 800);
    return () => clearTimeout(t);
  }, [seekFlash]);

  // Handle double click for fullscreen
  const handleVideoDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMobile) return; // di HP tap dua kali dipakai untuk lompat 10 detik
    toggleFullscreen();
  }, [isMobile, toggleFullscreen]);

  // Show/hide controls on mouse movement
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener("pointermove", handleMouseMove);
      container.addEventListener("pointerenter", handleMouseMove);
    }
    
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      if (container) {
        container.removeEventListener("pointermove", handleMouseMove);
        container.removeEventListener("pointerenter", handleMouseMove);
      }
    };
  }, [handleMouseMove]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // Klik di dalam menu / tombol gerigi / lapisan penutupnya diurus elemen itu sendiri.
      const insideSettings = (event.target as Element | null)?.closest?.("[data-settings-menu]");
      if (settingsMenuOpen && !insideSettings) {
        setSettingsMenuOpen(false);
      }
      if (volumeSliderOpen) {
        setVolumeSliderOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSettingsMenuOpen(false);
        setVolumeSliderOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsMenuOpen, volumeSliderOpen]);

  // Update video events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    
    const handleLoadedMetadata = () => {
      setDuration(video.duration);
      setIsLoading(false);
      setError(null);
    };
    
    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      onProgressRef.current?.(video.currentTime, video.duration);
      
      // Update buffered progress
      if (video.buffered.length > 0) {
        const bufferedEnd = video.buffered.end(video.buffered.length - 1);
        setBuffered((bufferedEnd / video.duration) * 100);
      }
    };
    
    // Ikuti status asli video (autoplay ditolak, tombol media, PiP, dll.).
    const handlePlayState = () => setIsPlaying(!video.paused);

    const handleEnded = () => {
      setIsPlaying(false);
      if (onEnded) onEnded();
    };
    
    const handleNetworkError = (e: Event) => {
      // Sumber HLS ditangani hls.js (lihat effect di atas).
      if (useHlsJs) return;
      const target = e.target as HTMLVideoElement;
      if (!target.error) return;

      if (retryCount < maxRetries) {
        setRetryCount((prev) => prev + 1);
        setIsRetrying(true);
        setTimeout(() => {
          if (videoRef.current) {
            const separator = src.includes("?") ? "&" : "?";
            videoRef.current.src = `${src}${separator}_t=${Date.now()}`;
            videoRef.current.load();
            setIsRetrying(false);
          }
        }, 2000);
        return;
      }

      const messages: Record<number, string> = {
        [target.error.MEDIA_ERR_ABORTED]: "Pemutaran dibatalkan.",
        [target.error.MEDIA_ERR_NETWORK]: "Koneksi bermasalah. Periksa internet lalu coba lagi.",
        [target.error.MEDIA_ERR_DECODE]: "Format video tidak didukung.",
        [target.error.MEDIA_ERR_SRC_NOT_SUPPORTED]: "Sumber video tidak didukung. Coba server lain.",
      };
      setError(messages[target.error.code] || "Gagal memuat video. Coba server lain.");
      setIsLoading(false);
      if (onError) onError();
    };
    
    const handleCanPlay = () => {
      setIsLoading(false);
      setRetryCount(0); // Reset retry count on successful load
    };
    
    const handleWaiting = () => {
      setIsBuffering(true);
    };
    
    const handlePlaying = () => {
      setIsLoading(false);
      setIsBuffering(false);
    };

    const handleEnterPiP = () => {
      setIsMiniPlayer(true);
    };

    const handleLeavePiP = () => {
      setIsMiniPlayer(false);
    };
    
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("play", handlePlayState);
    video.addEventListener("pause", handlePlayState);
    video.addEventListener("error", handleNetworkError);
    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handlePlaying);
    video.addEventListener("enterpictureinpicture", handleEnterPiP);
    video.addEventListener("leavepictureinpicture", handleLeavePiP);
    
    return () => {
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("play", handlePlayState);
      video.removeEventListener("pause", handlePlayState);
      video.removeEventListener("error", handleNetworkError);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("enterpictureinpicture", handleEnterPiP);
      video.removeEventListener("leavepictureinpicture", handleLeavePiP);
    };
  }, [onError, onEnded, src, useHlsJs, retryCount, maxRetries]);

  // Handle fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement
      );
      setIsFullscreen(isCurrentlyFullscreen);
      if (!isCurrentlyFullscreen) setIsLocked(false);
      // Keluar fullscreen (tombol kembali / gestur): lepas kunci landscape.
      if (!isCurrentlyFullscreen) unlockOrientation();
    };
    
    // Listen for fullscreen changes
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);
    
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
      
      // Pindah halaman saat masih terkunci: lepas kuncinya.
      if (isOrientationLockedRef.current) unlockOrientation();
    };
  }, [unlockOrientation]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!videoRef.current || isLocked) return;
      // Sedang mengetik (komentar, pencarian): huruf dan spasi bukan pintasan pemutar.
      if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable=true]")) return;
      
      switch (e.key) {
        case " ":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          skip(-5);
          break;
        case "ArrowRight":
          skip(5);
          break;
        case "ArrowUp":
          e.preventDefault();
          handleVolumeChange([Math.min(1, volume + 0.1)]);
          break;
        case "ArrowDown":
          e.preventDefault();
          handleVolumeChange([Math.max(0, volume - 0.1)]);
          break;
        case "f":
          toggleFullscreen();
          break;
        case "m":
          toggleMute();
          break;
        case "t":
          toggleTheaterMode();
          break;
        case "i":
          toggleMiniPlayer();
          break;
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, skip, handleVolumeChange, toggleMute, toggleFullscreen, toggleTheaterMode, toggleMiniPlayer, volume, isLocked]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative bg-black overflow-hidden transition-all duration-300 ease-in-out",
        isFullscreen
          ? "fixed inset-0 w-screen h-screen z-50"
          : isTheaterMode
            ? "w-full max-w-none"
            : "w-full aspect-video",
        isMiniPlayer ? "fixed bottom-4 right-4 w-80 h-45 z-50 rounded-lg shadow-2xl" : "",
        className
      )}
    >
      <video
        ref={videoRef}
        src={useHlsJs ? undefined : src}
        className={cn(
          "w-full h-full object-contain transition-all duration-300 ease-in-out",
          isFullscreen ? "max-w-full max-h-full" : ""
        )}
        onClick={handleVideoClick}
        onDoubleClick={handleVideoDoubleClick}
        // Layar awal hilang saat diputar atau dilompati (mis. lanjut dari riwayat).
        onPlay={() => setShowPoster(false)}
        onSeeked={() => setShowPoster(false)}
        crossOrigin="anonymous"
        controls={false}
        playsInline
        style={{
          aspectRatio: isFullscreen ? "16/9" : "auto"
        }}
      >
        {iosTrackUrl && (
          <track
            key={iosTrackUrl}
            ref={iosTrackRef}
            kind="subtitles"
            src={iosTrackUrl}
            srcLang={activeSubtitle?.lang || "id"}
            label={activeSubtitle?.label || "Subtitle"}
          />
        )}
      </video>
      {showPoster && <PlayerPoster poster={poster} thumbnail={thumbnail} />}

      {/* Subtitle (gaya seperti aplikasi): teks putih + outline hitam. Ukuran & jarak
          mengikuti tinggi player; saat bar kontrol tampil, teks bawah naik di atasnya. */}
      {(cueText || (subtitlePreview && settingsMenuOpen)) && (() => {
        const h = playerHeight || 360;
        const edge = (subtitleSettings.margin / 100) * h;
        // Gradien bar kontrol cukup tinggi; teks boleh menumpang di bagian atasnya.
        // Di HP tanpa gradien: teks tepat di atas tulisan waktu.
        const barHeight = showControls && !isLocked ? controlsHeight : 0;
        const bottomOffset = isMobile ? Math.max(edge, barHeight - 16) : edge + Math.max(0, barHeight - 12);
        const topOffset = Math.max(edge, isMobile && barHeight ? 52 : 8);
        const offset = subtitleSettings.position === "top" ? topOffset : bottomOffset;
        const pad = subtitleSettings.padding;
        return (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 flex justify-center px-[3%] transition-[bottom,top] duration-300 ease-in-out"
            style={{ [subtitleSettings.position === "top" ? "top" : "bottom"]: Math.round(offset) }}
          >
            <p
              className="max-w-[90%] whitespace-pre-line rounded-md text-center font-semibold leading-snug text-white"
              style={{
                fontSize: `${(subtitleBasePx(h) * subtitleSettings.fontSize).toFixed(1)}px`,
                padding: `${(pad * 0.5).toFixed(2)}em ${pad.toFixed(2)}em`,
                backgroundColor: `rgba(0, 0, 0, ${subtitleSettings.bgOpacity})`,
                textShadow:
                  subtitleSettings.bgOpacity < 0.5
                    ? "2px 2px 3px rgba(0,0,0,0.9), -1px -1px 2px rgba(0,0,0,0.9), 1px -1px 2px rgba(0,0,0,0.9), -1px 1px 2px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.8)"
                    : "none",
                WebkitTextStroke: subtitleSettings.bgOpacity < 0.5 ? "0.5px rgba(0,0,0,0.8)" : "none",
              }}
            >
              {cueText || "Contoh subtitle\nseperti ini tampilannya"}
            </p>
          </div>
        );
      })()}

      {/* Menu setting ala YouTube: menempel di kanan bawah player, tepat di atas bar kontrol.
          Di HP (bukan layar penuh) player terlalu pendek, jadi menu tampil sebagai panel
          dari bawah layar; video & contoh subtitle tetap terlihat di atasnya.
          Lapisan transparan menutup menu saat area di luar menu diklik (tanpa mem-pause video). */}
      {settingsMenuOpen && !settingsAsSheet && (
        <div
          data-settings-menu
          className="absolute inset-0 z-30"
          onClick={(e) => {
            e.stopPropagation();
            setSettingsMenuOpen(false);
          }}
        />
      )}
      <AnimatePresence>
        {settingsMenuOpen && !settingsAsSheet && (
          <motion.div
            data-settings-menu
            role="menu"
            className="absolute right-3 z-40 w-64 max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl border border-white/10 bg-black/90 shadow-2xl backdrop-blur-md"
            style={
              isMobile
                ? // HP layar penuh: tombolnya di kanan atas, menu terbuka tepat di bawahnya.
                  { top: 56, maxHeight: "calc(100% - 68px)", transformOrigin: "top right" }
                : {
                    bottom: isFullscreen ? SETTINGS_BOTTOM_FULLSCREEN : SETTINGS_BOTTOM,
                    maxHeight: `calc(100% - ${(isFullscreen ? SETTINGS_BOTTOM_FULLSCREEN : SETTINGS_BOTTOM) + 16}px)`,
                    transformOrigin: "bottom right",
                  }
            }
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
          >
          <SettingsPanel
            playbackSpeed={playbackSpeed}
            onSpeedChange={handleSpeedChange}
            qualities={qualities}
            quality={quality}
            onQualityChange={handleQualityChange}
            subtitles={subtitles}
            activeSubtitleLang={activeSubtitle?.lang ?? SUBTITLE_OFF}
            onSubtitleChange={handleSubtitleChange}
            subtitleSettings={subtitleSettings}
            onSubtitleSettingsChange={handleSubtitleSettingsChange}
            initialPage={settingsPage}
            onPageChange={(pg) => setSubtitlePreview(pg === "subtitleStyle")}
          />
          </motion.div>
        )}
      </AnimatePresence>
      {settingsAsSheet &&
        createPortal(
          <AnimatePresence>
            {settingsMenuOpen && (
              <div className="fixed inset-0 z-[10000]" data-settings-menu>
                <motion.div
                  className="absolute inset-0 bg-black/40"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSettingsMenuOpen(false);
                  }}
                />
                <motion.div
                  role="menu"
                  className="absolute inset-x-0 bottom-0 max-h-[55vh] overflow-y-auto rounded-t-2xl border-t border-white/10 bg-neutral-950 pb-[env(safe-area-inset-bottom)] shadow-2xl"
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/25" />
                <SettingsPanel
                  playbackSpeed={playbackSpeed}
                  onSpeedChange={handleSpeedChange}
                  qualities={qualities}
                  quality={quality}
                  onQualityChange={handleQualityChange}
                  subtitles={subtitles}
                  activeSubtitleLang={activeSubtitle?.lang ?? SUBTITLE_OFF}
                  onSubtitleChange={handleSubtitleChange}
                  subtitleSettings={subtitleSettings}
                  onSubtitleSettingsChange={handleSubtitleSettingsChange}
                  initialPage={settingsPage}
            onPageChange={(pg) => setSubtitlePreview(pg === "subtitleStyle")}
                />
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Loading indicator */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm z-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex flex-col items-center space-y-3">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              <p className="text-white text-sm">Memuat...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Buffering indicator */}
      <AnimatePresence>
        {/* HP saat kontrol tampil: pojok ini berisi tombol, tandanya pindah ke tombol tengah. */}
        {isBuffering && !isLoading && !(isMobile && showControls && !isLocked) && (
          <motion.div
            className="absolute top-4 right-4 z-20"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 bg-black/60 backdrop-blur-sm rounded-full px-3 py-1.5">
              <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              <span className="text-white text-xs">Buffering...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Retry indicator */}
      <AnimatePresence>
        {isRetrying && (
          <motion.div
            className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 bg-orange-500/90 backdrop-blur-sm rounded-full px-4 py-2">
              <RefreshCw className="w-4 h-4 text-white animate-spin" />
              <span className="text-white text-sm">Retrying... ({retryCount}/{maxRetries})</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Network status indicator */}
      <AnimatePresence>
        {networkStatus === 'offline' && (
          <motion.div
            className="absolute top-4 left-4 z-20"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 bg-black/60 backdrop-blur-sm rounded-full px-3 py-1.5">
              <WifiOff className="h-3 w-3 text-orange-400" />
              <span className="text-white text-xs">Offline</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Error message */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="text-center p-6 max-w-md">
              <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-4">
                <X className="h-8 w-8 text-red-500" />
              </div>
              <p className="text-white mb-4">{error}</p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <Button
                  onClick={() => {
                    setRetryCount(0);
                    setError(null);
                    setIsLoading(true);
                    if (videoRef.current) {
                      videoRef.current.load();
                    }
                  }}
                  className="bg-primary hover:bg-primary/90"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Coba lagi
                </Button>
                {onError && (
                  <Button
                    onClick={onError}
                    variant="outline"
                    className="border-white/20 text-white hover:bg-white/10"
                  >
                    Coba server lain
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Video controls */}
      <AnimatePresence>
        {showControls && !isLocked && (
          <motion.div
            ref={controlsRef}
            className={cn(
              "absolute bottom-0 left-0 right-0 z-20",
              !isMobile
                ? "bg-gradient-to-t from-black via-black/80 to-transparent p-4"
                : isFullscreen
                  ? "px-6 pb-3"
                  : "px-3 pb-1"
            )}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3 }}
          >
            {isMobile && (
              // HP (ala YouTube): waktu di kiri, layar penuh di kanan, progress bar di bawahnya.
              <div className="flex items-center justify-between gap-2">
                <div className="text-white text-xs font-medium tabular-nums">
                  {formatTime(displayTime)} <span className="text-white/60">/ {formatTime(duration)}</span>
                </div>
                <div className="-mr-2 flex items-center">
                  {isFullscreen && onShowEpisodes && (
                    <TouchButton
                      icon={ListVideo}
                      label="Daftar episode"
                      onClick={async () => {
                        await toggleFullscreen();
                        onShowEpisodes();
                      }}
                    />
                  )}
                  {isFullscreen && onNextEpisode && (
                    <TouchButton icon={SkipForward} label="Episode berikutnya" onClick={onNextEpisode} />
                  )}
                  <TouchButton
                    icon={isFullscreen ? Minimize : Maximize}
                    label={isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
                    onClick={toggleFullscreen}
                  />
                </div>
              </div>
            )}

            {/* Progress bar: klik, atau geser (mouse/jari) dengan label menit:detik. */}
            <div
              ref={progressBarRef}
              role="slider"
              aria-label="Posisi video"
              aria-valuemin={0}
              aria-valuemax={Math.floor(duration) || 0}
              aria-valuenow={Math.floor(displayTime)}
              aria-valuetext={formatTime(displayTime)}
              // Area sentuh lebih tinggi dari jalurnya supaya mudah digeser.
              className={cn(
                "relative w-full flex items-center cursor-pointer group z-40 select-none",
                isMobile ? "h-6" : "h-4 mb-2"
              )}
              style={{ touchAction: "none" }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={handleScrubStart}
              onPointerMove={handleScrubMove}
              onPointerUp={handleScrubEnd}
              onPointerCancel={handleScrubCancel}
              onPointerLeave={() => setHoverScrub(null)}
            >
              {/* Jalur, buffer, dan bagian yang sudah ditonton menebal bersamaan saat hover/geser. */}
              <div
                className={cn(
                  "relative w-full bg-white/20 rounded-full overflow-hidden transition-[height] duration-150",
                  isScrubbing ? "h-1.5" : "h-1 group-hover:h-1.5"
                )}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-white/30"
                  style={{ width: `${Math.min(buffered, 100)}%` }}
                />
                {hoverScrub && !isScrubbing && (
                  <div
                    className="absolute inset-y-0 left-0 bg-white/40"
                    style={{ width: `${hoverScrub.ratio * 100}%` }}
                  />
                )}
                <div
                  className="absolute inset-y-0 left-0 bg-primary"
                  style={{ width: `${playedPercent}%` }}
                />
              </div>
              <div
                className={cn(
                  "absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-lg ring-2 ring-white/80 transition-transform duration-150 pointer-events-none",
                  isScrubbing ? "scale-125" : isMobile ? "scale-100" : "scale-0 group-hover:scale-100"
                )}
                style={{ left: `${playedPercent}%` }}
              />
              {/* Label waktu: mengikuti jari/kursor saat digeser, atau posisi kursor saat hover. */}
              {(isScrubbing || hoverScrub) && duration > 0 && (
                <div
                  className="pointer-events-none absolute bottom-full mb-2 flex -translate-x-1/2 flex-col items-center gap-1"
                  style={{ left: scrubLabelLeft }}
                >
                  {showPreview && (
                    <div className="flex aspect-video w-40 items-center overflow-hidden rounded-md bg-black shadow-lg ring-2 ring-white/80">
                      {preview.tile ? (
                        <div data-preview-tile className="w-full" style={preview.tile} />
                      ) : preview.image ? (
                        <img src={preview.image} alt="" className="h-full w-full object-contain" />
                      ) : (
                        <div className="h-full w-full animate-pulse bg-white/15" />
                      )}
                    </div>
                  )}
                  <span className="rounded-md bg-black/85 px-2 py-1 text-xs font-semibold tabular-nums text-white shadow-lg ring-1 ring-white/10">
                    {formatTime(isScrubbing ? displayTime : (hoverScrub?.ratio ?? 0) * duration)}
                  </span>
                </div>
              )}
            </div>

            {isMobile ? null : (
              // Desktop layout with horizontal controls
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {/* Play/Pause button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay();
                    }}
                    className="text-white hover:text-primary hover:bg-white/20 h-10 w-10 rounded-full"
                  >
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-1" />}
                  </Button>
                  
                  {/* Skip buttons */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      skip(-5);
                    }}
                    className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    <SkipBack className="h-4 w-4" />
                  </Button>
                  
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      skip(5);
                    }}
                    className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    <SkipForward className="h-4 w-4" />
                  </Button>
                  
                  {/* Volume control */}
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMute();
                      }}
                      className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </Button>
                    <AnimatePresence>
                      {volumeSliderOpen && (
                        <motion.div
                          className="w-24"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "6rem" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <Slider
                            value={[isMuted ? 0 : volume]}
                            max={1}
                            step={0.05}
                            onValueChange={handleVolumeChange}
                            className="w-full"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        setVolumeSliderOpen(!volumeSliderOpen);
                      }}
                      className="text-white hover:text-primary hover:bg-white/20 h-6 w-6 rounded-full"
                    >
                      {volumeSliderOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </Button>
                  </div>
                  
                  {/* Time display */}
                  <div className="text-white text-sm font-medium">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  {/* Theater mode button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTheaterMode();
                    }}
                    className={cn(
                      "h-8 w-8 rounded-full",
                      isTheaterMode 
                        ? "text-primary bg-white/20" 
                        : "text-white hover:text-primary hover:bg-white/20"
                    )}
                  >
                    <PictureInPicture2 className="h-4 w-4" />
                  </Button>
                  
                  {/* Mini player button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMiniPlayer();
                    }}
                    className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    <PictureInPicture className="h-4 w-4" />
                  </Button>
                  
                  {/* Settings button */}
                  <div className="relative">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                      data-settings-menu
                      aria-label="Pengaturan"
                      aria-expanded={settingsMenuOpen}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (settingsMenuOpen) setSettingsMenuOpen(false);
                        else openSettings("main");
                      }}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                    
                  </div>
                  
                  {/* Download button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                    asChild
                  >
                    <a href={src} download title={title}>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                  
                  {/* Fullscreen button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFullscreen();
                    }}
                    className="text-white hover:text-primary hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    {isFullscreen ? (
                      <Minimize className="h-4 w-4" />
                    ) : (
                      <Maximize className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* HP (ala YouTube): video diredupkan selama kontrol tampil; judul di kiri atas,
          tombol di kanan atas. Susunannya sama di mode biasa dan layar penuh. */}
      <AnimatePresence>
        {isMobile && showControls && !isLocked && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-[5] bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isMobile && showControls && !isLocked && (
          <motion.div
            // Hanya tombolnya yang menerima sentuhan; tap di sela-selanya tetap ke video.
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center gap-1 [&>button]:pointer-events-auto",
              isFullscreen ? "px-4 pt-2" : "px-1"
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {isFullscreen && <TouchButton icon={ChevronLeft} label="Kembali" onClick={toggleFullscreen} />}
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{isFullscreen ? title : ""}</p>
            <TouchButton
              icon={isMuted || volume === 0 ? VolumeX : Volume2}
              label={isMuted || volume === 0 ? "Bunyikan" : "Bisukan"}
              onClick={() => {
                toggleMute();
                resetControlsTimer();
              }}
            />
            <TouchButton icon={Lock} label="Kunci layar" onClick={() => setIsLocked(true)} />
            {subtitles.length > 0 && (
              <TouchButton icon={Captions} label="Subtitle" onClick={() => openSettings("subtitle")} data-settings-menu />
            )}
            <TouchButton icon={Settings} label="Pengaturan" onClick={() => openSettings("main")} data-settings-menu />
          </motion.div>
        )}
      </AnimatePresence>

      {isLocked && !error && (
        <PlayerLock
          onUnlock={() => {
            setIsLocked(false);
            resetControlsTimer();
          }}
        />
      )}

      {/* HP: tombol tengah (mundur 10 dtk, play/pause, maju 10 dtk) mengikuti kontrol. */}
      <AnimatePresence>
        {isMobile && (showControls || !isPlaying) && !isLocked && !settingsMenuOpen && !isLoading && !error && (
          <motion.div
            className={cn(
              "pointer-events-none absolute inset-0 z-30 flex items-center justify-center",
              isFullscreen ? "gap-16" : "gap-10"
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Button
              variant="ghost"
              size="icon"
              aria-label="Mundur 10 detik"
              onClick={(e) => {
                e.stopPropagation();
                skip(-10);
              }}
              className="h-12 w-12 rounded-full text-white hover:bg-white/20 hover:text-white pointer-events-auto"
            >
              <RotateCcw className={isFullscreen ? "!size-7" : "!size-6"} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={isPlaying ? "Jeda" : "Putar"}
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
                resetControlsTimer();
              }}
              className={cn(
                "pointer-events-auto relative rounded-full bg-black/40 text-white hover:bg-black/60 hover:text-white",
                isFullscreen ? "h-16 w-16 [&_svg]:size-9" : "h-12 w-12 [&_svg]:size-6"
              )}
            >
              {isBuffering && (
                <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              )}
              {isPlaying ? <Pause className="fill-current" /> : <Play className="ml-0.5 fill-current" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Maju 10 detik"
              onClick={(e) => {
                e.stopPropagation();
                skip(10);
              }}
              className="h-12 w-12 rounded-full text-white hover:bg-white/20 hover:text-white pointer-events-auto"
            >
              <RotateCw className={isFullscreen ? "!size-7" : "!size-6"} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tanda lompat 10 detik saat tap dua kali (HP). */}
      <AnimatePresence>
        {seekFlash && (
          <motion.div
            key={seekFlash.side}
            className={cn(
              "pointer-events-none absolute inset-y-0 z-30 flex w-1/3 items-center justify-center",
              seekFlash.side === "left" ? "left-0 rounded-r-full" : "right-0 rounded-l-full"
            )}
            style={{ background: "rgba(255,255,255,0.12)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <span className="flex items-center gap-1 text-sm font-semibold text-white">
              {seekFlash.side === "left" ? <RotateCcw className="h-4 w-4" /> : <RotateCw className="h-4 w-4" />}
              {seekFlash.side === "left" ? "-" : "+"}
              {seekFlash.seconds} dtk
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Play button overlay (desktop) */}
      <AnimatePresence>
        {!isPlaying && !isLoading && !error && (
          <>
            {isMobile ? null : (
              // Desktop: Larger play button in the center
              <motion.div
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.3 }}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlay();
                  }}
                  className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm hover:bg-white/30 text-white pointer-events-auto transition-all duration-200 hover:scale-105"
                >
                  <Play className="h-10 w-10 ml-1" />
                </Button>
              </motion.div>
            )}
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default VideoPlayer;
